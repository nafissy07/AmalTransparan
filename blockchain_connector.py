import os
import json
from pathlib import Path
from web3 import Web3
from dotenv import load_dotenv

BASE = Path(__file__).parent
load_dotenv(BASE / ".env")

CHAIN_ID_SEPOLIA = 11155111


def hubungkan_blockchain():
    rpc_url = os.getenv("SEPOLIA_RPC_URL")
    if not rpc_url:
        raise RuntimeError("SEPOLIA_RPC_URL belum diisi di file .env")

    w3 = Web3(Web3.HTTPProvider(rpc_url))
    if not w3.is_connected():
        raise RuntimeError("Tidak bisa terhubung ke RPC Sepolia. Cek SEPOLIA_RPC_URL.")

    if w3.eth.chain_id != CHAIN_ID_SEPOLIA:
        raise RuntimeError(f"RPC bukan Sepolia (chain id {w3.eth.chain_id}).")

    alamat = os.getenv("CONTRACT_ADDRESS")
    if not alamat:
        path_deploy = BASE / "deployment.json"
        if path_deploy.exists():
            alamat = json.loads(path_deploy.read_text())["address"]
    if not alamat:
        raise RuntimeError("CONTRACT_ADDRESS belum diisi di .env")

    with open(BASE / "contracts" / "Contract.json", encoding="utf-8") as f:
        abi = json.load(f)
    if isinstance(abi, dict):  # kalau yang disalin artifact utuh
        abi = abi["abi"]

    kontrak = w3.eth.contract(
        address=Web3.to_checksum_address(alamat),
        abi=abi
    )
    return w3, kontrak