import json
import os
from pathlib import Path

from web3 import Web3

# Folder utama proyek
BASE_DIR = Path(__file__).resolve().parent

# Lokasi file deployment dan ABI.
# ABI diutamakan dari folder abi/ karena folder artifacts/ tidak ikut
# di-commit (di-.gitignore), sehingga tidak tersedia di Streamlit Cloud.
DEPLOYMENT_PATH = BASE_DIR / "deployment.json"

ABI_CANDIDATES = (
    BASE_DIR / "abi" / "AmalTransparan.json",
    BASE_DIR
    / "artifacts"
    / "contracts"
    / "AmalTransparan.sol"
    / "AmalTransparan.json",
    # Cadangan dari pekerjaan tim (sesuai contoh struktur di modul).
    BASE_DIR / "contracts" / "Contract.json",
)


def _secret(nama, default=None):
    """Ambil nilai dari environment, lalu Streamlit secrets, lalu default."""
    nilai_env = os.getenv(nama)
    if nilai_env is not None:
        return nilai_env

    try:
        import streamlit as st

        if nama in st.secrets:
            return st.secrets[nama]
    except Exception:
        # Streamlit secrets tidak selalu tersedia (mis. saat dijalankan
        # sebagai skrip Python biasa).
        pass

    return default


def _baca_deployment():
    if not DEPLOYMENT_PATH.exists():
        return {}

    with open(DEPLOYMENT_PATH, "r", encoding="utf-8") as file:
        return json.load(file)


DEPLOYMENT = _baca_deployment()

# Konfigurasi koneksi.
# Untuk Sepolia: isi SEPOLIA_RPC_URL dan CONTRACT_ADDRESS di secrets/env.
# Untuk Hardhat Local: nilai default di bawah akan dipakai.
CONTRACT_ADDRESS = (
    _secret("CONTRACT_ADDRESS", None)
    or DEPLOYMENT.get("address")
)

_chain_id_secret = _secret("CHAIN_ID", None)
CHAIN_ID = int(
    _chain_id_secret
    if _chain_id_secret not in (None, "")
    else DEPLOYMENT.get("chainId", 31337)
)

# RPC publik hanya cadangan agar aplikasi tetap bisa membaca kontrak
# bila secrets belum diisi. Untuk riwayat event penuh, gunakan Alchemy.
_RPC_DEFAULT = (
    "https://ethereum-sepolia-rpc.publicnode.com"
    if CHAIN_ID == 11155111
    else "http://127.0.0.1:8545"
)

RPC_URL = (
    _secret("SEPOLIA_RPC_URL", None)
    or DEPLOYMENT.get("rpcUrl")
    or _RPC_DEFAULT
)

# Blok pertama saat kontrak di-deploy. Dipakai agar pembacaan event tidak
# dimulai dari blok 0 (mahal/ditolak oleh banyak RPC publik).
_deploy_block_secret = _secret("DEPLOY_BLOCK", None)
DEPLOY_BLOCK = int(
    DEPLOYMENT.get("deploymentBlock", 0)
    if _deploy_block_secret in (None, "", 0, "0")
    else _deploy_block_secret
)

# Ukuran rentang blok per eth_getLogs. Beberapa RPC gratis membatasi
# jumlah blok; nilainya bisa diatur lewat env/secrets LOG_CHUNK_SIZE.
LOG_CHUNK_SIZE = int(_secret("LOG_CHUNK_SIZE", 2000))


def nama_jaringan(chain_id):
    if int(chain_id) == 11155111:
        return "Sepolia"
    if int(chain_id) == 31337:
        return "Hardhat Local"
    return f"Chain {chain_id}"


NAMA_JARINGAN = nama_jaringan(CHAIN_ID)


def _pilih_abi_path():
    for path in ABI_CANDIDATES:
        if path.exists():
            return path

    raise FileNotFoundError(
        "File ABI tidak ditemukan. Jalankan 'npx hardhat compile' "
        "lalu pastikan abi/AmalTransparan.json tersedia. "
        f"Lokasi yang dicari: {ABI_CANDIDATES}"
    )


def hubungkan_blockchain():
    """Menghubungkan Python ke blockchain (Sepolia atau Hardhat Local)."""

    if not CONTRACT_ADDRESS:
        raise ValueError(
            "Alamat kontrak belum diatur. Isi CONTRACT_ADDRESS pada "
            "secrets/env atau deployment.json."
        )

    contract_address = Web3.to_checksum_address(CONTRACT_ADDRESS)

    abi_path = _pilih_abi_path()
    with open(abi_path, "r", encoding="utf-8") as file:
        data_artifact = json.load(file)

    w3 = Web3(
        Web3.HTTPProvider(
            RPC_URL,
            request_kwargs={"timeout": 30}
        )
    )

    if not w3.is_connected():
        raise ConnectionError(
            "Blockchain tidak terhubung. Periksa SEPOLIA_RPC_URL "
            "(atau jalankan Hardhat Node untuk mode lokal)."
        )

    if w3.eth.chain_id != CHAIN_ID:
        raise ValueError(
            f"Chain ID tidak sesuai. Seharusnya {CHAIN_ID} "
            f"({NAMA_JARINGAN}), tetapi terhubung ke {w3.eth.chain_id}."
        )

    if len(w3.eth.get_code(contract_address)) == 0:
        raise ValueError(
            "Smart contract tidak ditemukan pada alamat deployment. "
            "Pastikan CONTRACT_ADDRESS sesuai dengan jaringan yang aktif."
        )

    # artifacts Hardhat berbentuk objek {"abi": [...]}, sedangkan
    # contracts/Contract.json berisi array ABI langsung.
    abi = (
        data_artifact
        if isinstance(data_artifact, list)
        else data_artifact["abi"]
    )

    kontrak = w3.eth.contract(
        address=contract_address,
        abi=abi
    )

    return w3, kontrak


def ambil_log_donasi(w3, kontrak, ukuran_chunk=None):
    """Membaca event DonationCreated secara bertahap per rentang blok.

    RPC publik seperti Alchemy/PublicNode membatasi jumlah blok per
    eth_getLogs. Pembacaan dari blok 0 sampai latest bisa ditolak, jadi
    event dibaca per chunk mulai dari DEPLOY_BLOCK. Jika provider menolak
    rentang tertentu, ukuran chunk diperkecil otomatis.
    """

    if ukuran_chunk is None:
        ukuran_chunk = LOG_CHUNK_SIZE

    event_donasi = kontrak.events.DonationCreated()
    blok_akhir = w3.eth.block_number
    mulai = DEPLOY_BLOCK

    if mulai > blok_akhir:
        return []

    hasil = []

    while mulai <= blok_akhir:
        selesai = min(mulai + ukuran_chunk - 1, blok_akhir)

        try:
            hasil.extend(
                event_donasi.get_logs(
                    from_block=mulai,
                    to_block=selesai
                )
            )
        except Exception:
            if ukuran_chunk <= 100:
                raise
            ukuran_chunk = max(100, ukuran_chunk // 2)
            continue

        mulai = selesai + 1

    return hasil


def ambil_id_donasi(kontrak, batas=1000):
    """Mencari ID donasi tanpa membaca event (fallback).

    Dipakai bila RPC tidak menyediakan riwayat event (mis. node pruned).
    Token ID dibuat berurutan mulai dari 1, jadi ID dicari berurutan
    sampai getDonation melempar error (donasi tidak ditemukan).
    """

    hasil = []

    for donation_id in range(1, batas + 1):
        try:
            data = kontrak.functions.getDonation(donation_id).call()
        except Exception:
            break

        if int(data[0]) == 0:
            break

        hasil.append(int(data[0]))

    return hasil


def ambil_donasi(donation_id):
    """Mengambil satu data donasi berdasarkan ID."""

    w3, kontrak = hubungkan_blockchain()

    data = kontrak.functions.getDonation(int(donation_id)).call()

    return {
        "id": data[0],
        "campaign_id": data[1],
        "nama_donatur": data[2],
        "alamat_donatur": data[3],
        "jumlah": data[4],
        "tujuan": data[5],
        "status": data[6],
        "timestamp": data[7],
    }


if __name__ == "__main__":
    try:
        w3, kontrak = hubungkan_blockchain()

        print("Koneksi blockchain berhasil!")
        print("Jaringan:", NAMA_JARINGAN)
        print("Chain ID:", w3.eth.chain_id)
        print("Alamat kontrak:", kontrak.address)
        print("Alamat pengelola:", kontrak.functions.pengelola().call())
        print("Deploy block:", DEPLOY_BLOCK)

    except Exception as error:
        print("Terjadi kesalahan:", error)
