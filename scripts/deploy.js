const { ethers, network, artifacts } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    console.log("Memulai deployment AmalTransparan...");

    const [deployer] = await ethers.getSigners();
    const balance = await ethers.provider.getBalance(deployer.address);

    console.log("Deployer:", deployer.address);
    console.log("Saldo:", ethers.formatEther(balance), "ETH");

    if (balance === 0n) {
        throw new Error(
            `Saldo deployer 0 pada jaringan ${network.name}. ` +
            "Ambil Sepolia ETH dari faucet untuk deploy ke testnet."
        );
    }

    const AmalTransparan = await ethers.getContractFactory("AmalTransparan");
    const amal = await AmalTransparan.deploy();

    const receipt = await amal.deploymentTransaction().wait();
    await amal.waitForDeployment();

    const contractAddress = await amal.getAddress();
    const net = await ethers.provider.getNetwork();
    const chainId = Number(net.chainId);

    const deploymentData = {
        contractName: "AmalTransparan",
        address: contractAddress,
        network: network.name,
        chainId: chainId,
        deploymentBlock: receipt.blockNumber,
        explorer: chainId === 11155111
            ? `https://sepolia.etherscan.io/address/${contractAddress}`
            : null
    };

    const deploymentPath = path.join(__dirname, "..", "deployment.json");

    fs.writeFileSync(
        deploymentPath,
        JSON.stringify(deploymentData, null, 4)
    );

    // ABI harus ikut repository karena artifacts/ tidak di-commit.
    // Streamlit Cloud tidak menjalankan Hardhat, jadi file ini yang dipakai.
    const artifact = await artifacts.readArtifact("AmalTransparan");
    const abiDir = path.join(__dirname, "..", "abi");

    fs.mkdirSync(abiDir, { recursive: true });
    fs.writeFileSync(
        path.join(abiDir, "AmalTransparan.json"),
        JSON.stringify(
            {
                contractName: "AmalTransparan",
                abi: artifact.abi
            },
            null,
            4
        )
    );

    console.log("==================================");
    console.log("AmalTransparan berhasil di-deploy!");
    console.log("Alamat kontrak:", contractAddress);
    console.log("Network:", network.name);
    console.log("Chain ID:", chainId);
    console.log("Deploy block:", receipt.blockNumber);
    console.log("ABI tersimpan di abi/AmalTransparan.json");
    console.log("Alamat & blok tersimpan di deployment.json");

    if (chainId === 11155111) {
        console.log(
            "Verifikasi kontrak dengan:\n" +
            `  npx hardhat verify --network sepolia ${contractAddress}`
        );
    }

    console.log("==================================");
}

main().catch((error) => {
    console.error("Deployment gagal:", error);
    process.exitCode = 1;
});
