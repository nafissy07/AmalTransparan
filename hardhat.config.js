
require("dotenv").config();

const { subtask } = require("hardhat/config");
const {
  TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD
} = require("hardhat/builtin-tasks/task-names");

require("@nomicfoundation/hardhat-toolbox");

// Paksa Hardhat memakai soljson.js yang menyertakan Z3
subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD).setAction(
  async ({ solcVersion }, hre, runSuper) => {
    if (solcVersion === "0.8.20") {
      const solc = require("solc");

      return {
        compilerPath: require.resolve("solc/soljson.js"),
        isSolcJs: true,
        version: solcVersion,
        longVersion: solc.version()
      };
    }

    return runSuper();
  }
);

module.exports = {
  solidity: {
    version: "0.8.24",
    settings: {
      evmVersion: "cancun",
      modelChecker: {
        engine: "chc",
        contracts: {
          "contracts/AmalTransparan.sol": ["AmalTransparan"]
        },
        targets: [
          "assert",
          "underflow",
          "overflow",
          "divByZero",
          "outOfBounds"
        ],
        timeout: 20000
      }
    }
  },

  networks: {
    sepolia: {
      // Fallback RPC publik hanya agar config valid saat menjalankan test.
      // Untuk deploy, isi SEPOLIA_RPC_URL di .env.
      url: process.env.SEPOLIA_RPC_URL
        || "https://ethereum-sepolia-rpc.publicnode.com",
      chainId: 11155111,
      accounts: process.env.DEPLOYER_PRIVATE_KEY
        ? [process.env.DEPLOYER_PRIVATE_KEY]
        : []
    }
  },

  // Diperlukan untuk "npx hardhat verify --network sepolia".
  // Isi ETHERSCAN_API_KEY di file .env (jangan di-commit).
  etherscan: {
    apiKey: process.env.ETHERSCAN_API_KEY || ""
  }
};
