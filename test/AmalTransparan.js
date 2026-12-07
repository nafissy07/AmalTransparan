
const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("AmalTransparan", function () {
  let contract;
  let pengelola;
  let pengawas;
  let donatur;
  let orangLain;

  const campaignId = "CAMPAIGN-001";
  const donorName = "Budi";
  const amount = 100n;
  const metadataURI = "ipfs://metadata-donasi-1";

  async function deployContract() {
    const AmalTransparan = await ethers.getContractFactory(
      "AmalTransparan"
    );

    const deployed = await AmalTransparan.deploy();
    await deployed.waitForDeployment();

    return deployed;
  }

  async function buatDonasi() {
    return contract.connect(donatur).createDonation(
      campaignId,
      donorName,
      amount,
      metadataURI
    );
  }

  async function prosesDonasi() {
    await buatDonasi();

    await contract.connect(pengelola).manageDonation(
      1,
      "Bantuan pendidikan"
    );
  }

  beforeEach(async function () {
    [pengelola, pengawas, donatur, orangLain] =
      await ethers.getSigners();

    contract = await deployContract();

    await contract.connect(pengelola).setPengawas(
      pengawas.address
    );
  });

  describe("Deployment", function () {
    it("Harus memiliki nama dan simbol NFT yang benar", async function () {
      expect(await contract.name()).to.equal("AmalTransparan");
      expect(await contract.symbol()).to.equal("AMAL");
    });

    it("Harus menetapkan pengelola saat deployment", async function () {
      expect(await contract.pengelola()).to.equal(
        pengelola.address
      );
    });

    it("Pengawas awal harus kosong", async function () {
      const freshContract = await deployContract();

      expect(await freshContract.pengawas()).to.equal(
        ethers.ZeroAddress
      );
    });
  });

  describe("Pengaturan Pengawas", function () {
    it("Pengelola dapat menetapkan pengawas", async function () {
      expect(await contract.pengawas()).to.equal(
        pengawas.address
      );
    });

    it("Orang lain tidak dapat menetapkan pengawas", async function () {
      await expect(
        contract.connect(orangLain).setPengawas(
          orangLain.address
        )
      ).to.be.revertedWith("Bukan pengelola");
    });

    it("Tidak boleh menetapkan alamat pengawas kosong", async function () {
      await expect(
        contract.connect(pengelola).setPengawas(
          ethers.ZeroAddress
        )
      ).to.be.revertedWith("Alamat tidak valid");
    });
  });

  describe("Create Donation", function () {
    it("Donatur dapat membuat donasi", async function () {
      await expect(buatDonasi())
        .to.emit(contract, "DonationCreated")
        .withArgs(
          1n,
          campaignId,
          donatur.address,
          amount
        );

      const donation = await contract.getDonation(1);

      expect(donation[0]).to.equal(1n);
      expect(donation[1]).to.equal(campaignId);
      expect(donation[2]).to.equal(donorName);
      expect(donation[3]).to.equal(donatur.address);
      expect(donation[4]).to.equal(amount);
      expect(donation[6]).to.equal(0n);
    });

    it("NFT harus dimiliki oleh donatur", async function () {
      await buatDonasi();

      expect(await contract.ownerOf(1)).to.equal(
        donatur.address
      );

      expect(await contract.getDonationOwner(1)).to.equal(
        donatur.address
      );
    });

    it("Saldo campaign harus bertambah", async function () {
      await buatDonasi();

      expect(
        await contract.campaignBalance(campaignId)
      ).to.equal(amount);
    });

    it("Tidak boleh membuat donasi tanpa campaign ID", async function () {
      await expect(
        contract.connect(donatur).createDonation(
          "",
          donorName,
          amount,
          metadataURI
        )
      ).to.be.revertedWith("Campaign wajib diisi");
    });

    it("Tidak boleh membuat donasi tanpa nama donatur", async function () {
      await expect(
        contract.connect(donatur).createDonation(
          campaignId,
          "",
          amount,
          metadataURI
        )
      ).to.be.revertedWith("Nama donatur wajib diisi");
    });

    it("Jumlah donasi harus lebih dari nol", async function () {
      await expect(
        contract.connect(donatur).createDonation(
          campaignId,
          donorName,
          0,
          metadataURI
        )
      ).to.be.revertedWith(
        "Jumlah donasi harus lebih dari 0"
      );
    });
  });

  describe("Manage Donation", function () {
    it("Pengelola dapat memproses donasi", async function () {
      await buatDonasi();

      await expect(
        contract.connect(pengelola).manageDonation(
          1,
          "Bantuan pendidikan"
        )
      )
        .to.emit(contract, "DonationManaged")
        .withArgs(1n, "Bantuan pendidikan");

      const donation = await contract.getDonation(1);

      expect(donation[5]).to.equal("Bantuan pendidikan");
      expect(donation[6]).to.equal(1n);
    });

    it("Orang lain tidak dapat memproses donasi", async function () {
      await buatDonasi();

      await expect(
        contract.connect(orangLain).manageDonation(
          1,
          "Bantuan pendidikan"
        )
      ).to.be.revertedWith("Bukan pengelola");
    });

    it("Tidak dapat memproses donasi yang tidak ditemukan", async function () {
      await expect(
        contract.connect(pengelola).manageDonation(
          999,
          "Bantuan"
        )
      ).to.be.revertedWith("Transaksi tidak ditemukan");
    });

    it("Tujuan donasi wajib diisi", async function () {
      await buatDonasi();

      await expect(
        contract.connect(pengelola).manageDonation(1, "")
      ).to.be.revertedWith("Tujuan wajib diisi");
    });

    it("Donasi tidak dapat diproses dua kali", async function () {
      await prosesDonasi();

      await expect(
        contract.connect(pengelola).manageDonation(
          1,
          "Bantuan kedua"
        )
      ).to.be.revertedWith(
        "Donasi sudah diproses sebelumnya"
      );
    });
  });

  describe("Distribute Donation", function () {
    it("Pengelola dapat menyalurkan bantuan", async function () {
      await prosesDonasi();

      await expect(
        contract.connect(pengelola).distributeDonation(
          campaignId,
          "Penerima bantuan",
          amount
        )
      )
        .to.emit(contract, "AssistanceDistributed")
        .withArgs(
          campaignId,
          "Penerima bantuan",
          amount
        );

      expect(
        await contract.campaignBalance(campaignId)
      ).to.equal(0n);

      expect(
        await contract.campaignDistributedTotal(campaignId)
      ).to.equal(amount);

      const donation = await contract.getDonation(1);
      expect(donation[6]).to.equal(2n);
    });

    it("Orang lain tidak dapat menyalurkan bantuan", async function () {
      await prosesDonasi();

      await expect(
        contract.connect(orangLain).distributeDonation(
          campaignId,
          "Penerima bantuan",
          amount
        )
      ).to.be.revertedWith("Bukan pengelola");
    });

    it("Tidak boleh menyalurkan dana melebihi saldo", async function () {
      await prosesDonasi();

      await expect(
        contract.connect(pengelola).distributeDonation(
          campaignId,
          "Penerima bantuan",
          200
        )
      ).to.be.revertedWith("Dana tidak mencukupi");
    });

    it("Nama penerima wajib diisi", async function () {
      await prosesDonasi();

      await expect(
        contract.connect(pengelola).distributeDonation(
          campaignId,
          "",
          amount
        )
      ).to.be.revertedWith("Nama penerima wajib diisi");
    });

    it("Jumlah bantuan harus lebih dari nol", async function () {
      await prosesDonasi();

      await expect(
        contract.connect(pengelola).distributeDonation(
          campaignId,
          "Penerima bantuan",
          0
        )
      ).to.be.revertedWith("Jumlah bantuan tidak valid");
    });

    // PENGUJIAN BARU 1
    it("Tidak menandai donasi sebagai tersalurkan penuh jika baru sebagian", async function () {
      // Donasi pertama sebesar 100
      await buatDonasi();

      // Donasi kedua sebesar 100
      await contract.connect(orangLain).createDonation(
        campaignId,
        "Siti",
        amount,
        metadataURI
      );

      // Pengelola memproses kedua donasi
      await contract.connect(pengelola).manageDonation(
        1,
        "Bantuan pendidikan"
      );

      await contract.connect(pengelola).manageDonation(
        2,
        "Bantuan kesehatan"
      );

      // Penyaluran pertama sebesar 100
      await contract.connect(pengelola).distributeDonation(
        campaignId,
        "Penerima pertama",
        100
      );

      // Penyaluran kedua hanya sebesar 50
      await contract.connect(pengelola).distributeDonation(
        campaignId,
        "Penerima kedua",
        50
      );

      // Donasi kedua masih berstatus MANAGED
      const donation = await contract.getDonation(2);

      expect(donation[6]).to.equal(1n);

      // Jumlah yang sudah disalurkan untuk donasi kedua adalah 50
      expect(
        await contract.donationDistributedAmount(2)
      ).to.equal(50n);
    });

    // PENGUJIAN BARU 2
    it("Menolak penyaluran yang melebihi jumlah donasi terkelola", async function () {
      // Buat donasi pertama sebesar 100
      await buatDonasi();

      // Buat donasi kedua sebesar 100, tetapi belum dikelola
      await contract.connect(orangLain).createDonation(
        campaignId,
        "Siti",
        amount,
        metadataURI
      );

      // Hanya donasi pertama yang diproses
      await contract.connect(pengelola).manageDonation(
        1,
        "Bantuan pendidikan"
      );

      // Saldo campaign 200, tetapi donasi terkelola hanya 100.
      // Penyaluran 150 harus ditolak.
      await expect(
        contract.connect(pengelola).distributeDonation(
          campaignId,
          "Penerima bantuan",
          150
        )
      ).to.be.revertedWith(
        "Dana donasi terkelola tidak mencukupi"
      );

      // Pastikan saldo kembali seperti semula
      expect(
        await contract.campaignBalance(campaignId)
      ).to.equal(200n);

      // Pastikan belum ada jumlah yang tercatat tersalurkan
      expect(
        await contract.campaignDistributedTotal(campaignId)
      ).to.equal(0n);

      expect(
        await contract.donationDistributedAmount(1)
      ).to.equal(0n);
    });
  });

  describe("Verify Donation", function () {
    it("Pengawas dapat memverifikasi bantuan yang sudah disalurkan", async function () {
      await prosesDonasi();

      await contract.connect(pengelola).distributeDonation(
        campaignId,
        "Penerima bantuan",
        amount
      );

      await expect(
        contract.connect(pengawas).verifyDonation(campaignId)
      )
        .to.emit(contract, "DonationVerified")
        .withArgs(campaignId, true);

      const donation = await contract.getDonation(1);
      expect(donation[6]).to.equal(3n);
    });

    it("Orang lain tidak dapat memverifikasi donasi", async function () {
      await expect(
        contract.connect(orangLain).verifyDonation(campaignId)
      ).to.be.revertedWith("Bukan pengawas");
    });

    it("Tidak dapat memverifikasi campaign yang tidak ditemukan", async function () {
      await expect(
        contract.connect(pengawas).verifyDonation("TIDAK-ADA")
      ).to.be.revertedWith("Transaksi tidak ditemukan");
    });

    it("Tidak dapat memverifikasi bantuan yang belum disalurkan", async function () {
      await buatDonasi();

      await expect(
        contract.connect(pengawas).verifyDonation(campaignId)
      ).to.be.revertedWith(
        "Belum ada bantuan yang disalurkan"
      );
    });
  });

  describe("History and Donation Data", function () {
    it("Harus menampilkan riwayat donasi campaign", async function () {
      await buatDonasi();

      const history = await contract.getHistory(campaignId);

      expect(history.length).to.equal(1);
      expect(history[0]).to.equal(1n);
    });

    it("Harus menolak membaca donasi yang tidak ditemukan", async function () {
      await expect(
        contract.getDonation(999)
      ).to.be.revertedWith("Donation not found");
    });
  });
});
