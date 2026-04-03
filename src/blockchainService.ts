import { ethers } from "ethers";
import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config();

let ticketAbi: any;
try {
  ticketAbi = JSON.parse(
    fs.readFileSync(path.join(__dirname, "abi", "TicketSystem.json"), "utf8")
  );
} catch (error) {
  console.error("Failed to load TicketSystem.json ABI:", error);
  ticketAbi = []; // Fallback to avoid crash
}

/**
 * @title BlockchainService
 * @dev Handles all interactions with the TicketSystem smart contract.
 */
class BlockchainService {
  private _contract: ethers.Contract | null = null;
  private _isMock = false;
  private _mockTickets: Map<string, any> = new Map();

  constructor() {
    const rpcUrl = process.env.SEPOLIA_RPC_URL;
    const privateKey = process.env.PRIVATE_KEY;
    const contractAddress = process.env.CONTRACT_ADDRESS;

    if (!rpcUrl || !privateKey || !contractAddress) {
      console.warn("Blockchain configuration missing. Running in MOCK MODE for development.");
      this._isMock = true;
    }
  }

  private getContract() {
    if (this._isMock) return null;
    if (this._contract) return this._contract;

    const rpcUrl = process.env.SEPOLIA_RPC_URL;
    const privateKey = process.env.PRIVATE_KEY;
    const contractAddress = process.env.CONTRACT_ADDRESS;

    const provider = new ethers.JsonRpcProvider(rpcUrl);
    const wallet = new ethers.Wallet(privateKey!, provider);
    this._contract = new ethers.Contract(contractAddress!, ticketAbi, wallet);
    return this._contract;
  }

  async mintTicket(owner: string, eventName: string) {
    if (this._isMock) {
      const ticketId = Math.floor(Math.random() * 1000000).toString();
      const ticket = { ticketId, ownerAddress: owner, eventName, used: false };
      this._mockTickets.set(ticketId, ticket);
      return { success: true, transactionHash: "0x_mock_tx_" + Math.random().toString(16).slice(2), tokenId: ticketId };
    }

    try {
      const contract = this.getContract();
      const tx = await contract!.mintTicket(owner, eventName);
      const receipt = await tx.wait();
      return { success: true, transactionHash: receipt.hash };
    } catch (error: any) {
      console.error("Minting Error:", error);
      throw new Error(error.message || "Failed to mint ticket");
    }
  }

  async getTicket(ticketId: string) {
    if (this._isMock) {
      const ticket = this._mockTickets.get(ticketId);
      if (!ticket) throw new Error("Ticket not found in Mock DB");
      return ticket;
    }

    try {
      const contract = this.getContract();
      const ticket = await contract!.getTicket(ticketId);
      return {
        ticketId: ticket.ticketId.toString(),
        eventName: ticket.eventName,
        ownerAddress: ticket.ownerAddress,
        used: ticket.used,
      };
    } catch (error: any) {
      console.error("Fetch Error:", error);
      throw new Error(error.message || "Ticket not found");
    }
  }

  async transferTicket(ticketId: string, newOwner: string) {
    if (this._isMock) {
      const ticket = this._mockTickets.get(ticketId);
      if (!ticket) throw new Error("Ticket not found");
      ticket.ownerAddress = newOwner;
      return { success: true, transactionHash: "0x_mock_transfer_" + Math.random().toString(16).slice(2) };
    }

    try {
      const contract = this.getContract();
      const tx = await contract!.transferTicket(ticketId, newOwner);
      const receipt = await tx.wait();
      return { success: true, transactionHash: receipt.hash };
    } catch (error: any) {
      console.error("Transfer Error:", error);
      throw new Error(error.message || "Failed to transfer ticket");
    }
  }

  async verifyTicket(ticketId: string) {
    if (this._isMock) {
      const ticket = await this.getTicket(ticketId);
      return { isValid: !ticket.used, ticket };
    }

    try {
      const contract = this.getContract();
      const tx = await contract!.verifyTicket(ticketId);
      await tx.wait();
      
      const ticket = await this.getTicket(ticketId);
      return { isValid: !ticket.used, ticket };
    } catch (error: any) {
      console.error("Verification Error:", error);
      throw new Error(error.message || "Failed to verify ticket");
    }
  }

  async markUsed(ticketId: string) {
    if (this._isMock) {
      const ticket = this._mockTickets.get(ticketId);
      if (!ticket) throw new Error("Ticket not found");
      ticket.used = true;
      return { success: true, transactionHash: "0x_mock_mark_used_" + Math.random().toString(16).slice(2) };
    }

    try {
      const contract = this.getContract();
      const tx = await contract!.markTicketUsed(ticketId);
      const receipt = await tx.wait();
      return { success: true, transactionHash: receipt.hash };
    } catch (error: any) {
      console.error("Mark Used Error:", error);
      throw new Error(error.message || "Failed to mark ticket as used");
    }
  }

  isMock() {
    return this._isMock;
  }

  seedMockTicket(ticketId: string, owner: string, eventName: string, used: boolean) {
    if (this._isMock) {
      this._mockTickets.set(ticketId, { ticketId, ownerAddress: owner, eventName, used });
    }
  }
}

export const blockchainService = new BlockchainService();
