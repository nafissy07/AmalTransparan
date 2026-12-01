require("@nomicfoundation/hardhat-toolbox");

const path = require("path");
const { subtask } = require("hardhat/config");
const {
  TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD,
} = require("hardhat/builtin-tasks/task-names");

subtask(TASK_COMPILE_SOLIDITY_GET_SOLC_BUILD, async (args, hre, runSuper) => {
  if (args.solcVersion === "0.8.28") {
    return {
      compilerPath: path.join(__dirname, "node_modules", "solc", "soljson.js"),
      isSolcJs: true,
      version: args.solcVersion,
      longVersion: "0.8.28+commit.7893614a",
    };
  }
  return runSuper();
});

module.exports = {
  solidity: {
    version: "0.8.28",
    settings: {
      evmVersion: "cancun",
      optimizer: {
        enabled: true,
        runs: 200,
      },
      modelChecker: {
        engine: "chc",
        contracts: {
          "contracts/AmalTransparan.sol": ["AmalTransparan"]
        },
        targets: ["assert", "underflow", "overflow", "divByZero", "outOfBounds"],
        showProvedSafe: true,
        showUnproved: true,
        timeout: 20000
      }
    },
  },
  networks: {
    localhost: {
      url: "http://127.0.0.1:8545",
    }
  }
};