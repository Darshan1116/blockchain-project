import { ethers } from "hardhat";

async function main() {
  console.log("Deploying TicketSystem contract...");

  const TicketSystem = await ethers.getContractFactory("TicketSystem");
  const ticketSystem = await TicketSystem.deploy();

  await ticketSystem.waitForDeployment();

  const address = await ticketSystem.getAddress();
  console.log(`TicketSystem deployed to: ${address}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
