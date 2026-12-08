const { ethers, network } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
    console.log("Memulai deployment AmalTransparan...");

    const [deployer] = await ethers.getSigners();
    const balance = await ethers.provider.getBalance(deployer.address);

    console.log("Deployer:", deployer.address);
    console.log("Saldo:", ethers.formatEther(balance), "ETH");

    if (balance === 0n) {
        throw new Error("Saldo 0. Ambil Sepolia ETH dari faucet dulu.");
    }

    const AmalTransparan = await ethers.getContractFactory("AmalTransparan");
    const amal = await AmalTransparan.deploy();

    await amal.waitForDeployment();

    const contractAddress = await amal.getAddress();
    const net = await ethers.provider.getNetwork();

    const deploymentData = {
        contractName: "AmalTransparan",
        address: contractAddress,
        network: network.name,
        chainId: Number(net.chainId)
    };

    const deploymentPath = path.join(__dirname, "..", "deployment.json");

    fs.writeFileSync(
        deploymentPath,
        JSON.stringify(deploymentData, null, 4)
    );

    console.log("==================================");
    console.log("AmalTransparan berhasil di-deploy!");
    console.log("Alamat kontrak:", contractAddress);
    console.log("Network:", network.name);
    console.log("Chain ID:", Number(net.chainId));
    console.log("Alamat tersimpan di deployment.json");
    console.log("==================================");
}

main().catch((error) => {
    console.error("Deployment gagal:", error);
    process.exitCode = 1;
});