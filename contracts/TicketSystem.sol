// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title TicketSystem
 * @dev A gas-optimized contract for managing and verifying event tickets on-chain.
 */
contract TicketSystem {
    struct Ticket {
        uint256 ticketId;
        string eventName;
        address ownerAddress;
        bool used;
    }

    address public organizer;
    uint256 private _nextTicketId;

    // Mapping from ticketId to Ticket data
    mapping(uint256 => Ticket) public tickets;

    // Events for off-chain tracking and verification logs
    event TicketMinted(uint256 indexed ticketId, address indexed owner, string eventName);
    event TicketTransferred(uint256 indexed ticketId, address indexed from, address indexed to);
    event TicketVerified(uint256 indexed ticketId, address indexed owner, bool isValid);
    event TicketMarkedUsed(uint256 indexed ticketId, address indexed verifier);

    modifier onlyOrganizer() {
        require(msg.sender == organizer, "Caller is not the organizer");
        _;
    }

    modifier onlyTicketOwner(uint256 ticketId) {
        require(tickets[ticketId].ownerAddress == msg.sender, "Caller is not the ticket owner");
        _;
    }

    modifier ticketExists(uint256 ticketId) {
        require(tickets[ticketId].ownerAddress != address(0), "Ticket does not exist");
        _;
    }

    constructor() {
        organizer = msg.sender;
    }

    /**
     * @dev Mints a new ticket. Only callable by the organizer.
     * @param owner The address that will receive the ticket.
     * @param eventName The name of the event.
     */
    function mintTicket(address owner, string calldata eventName) external onlyOrganizer {
        require(owner != address(0), "Invalid owner address");
        
        uint256 ticketId = _nextTicketId++;
        tickets[ticketId] = Ticket({
            ticketId: ticketId,
            eventName: eventName,
            ownerAddress: owner,
            used: false
        });

        emit TicketMinted(ticketId, owner, eventName);
    }

    /**
     * @dev Transfers ticket ownership. Validates current ownership and usage status.
     * @param ticketId The ID of the ticket to transfer.
     * @param newOwner The address of the new owner.
     */
    function transferTicket(uint256 ticketId, address newOwner) 
        external 
        ticketExists(ticketId) 
        onlyTicketOwner(ticketId) 
    {
        require(newOwner != address(0), "Invalid new owner address");
        require(!tickets[ticketId].used, "Cannot transfer a used ticket");

        address oldOwner = tickets[ticketId].ownerAddress;
        tickets[ticketId].ownerAddress = newOwner;

        emit TicketTransferred(ticketId, oldOwner, newOwner);
    }

    /**
     * @dev Verifies if a ticket is valid (exists and not used).
     * @param ticketId The ID of the ticket to verify.
     * @return isValid Boolean indicating if the ticket can be used for entry.
     */
    function verifyTicket(uint256 ticketId) external ticketExists(ticketId) returns (bool isValid) {
        Ticket storage ticket = tickets[ticketId];
        
        // A ticket is valid if it hasn't been used yet
        isValid = !ticket.used;
        
        emit TicketVerified(ticketId, ticket.ownerAddress, isValid);
        return isValid;
    }

    /**
     * @dev Marks a ticket as used. Typically called by the organizer at the gate.
     * @param ticketId The ID of the ticket to mark as used.
     */
    function markTicketUsed(uint256 ticketId) external onlyOrganizer ticketExists(ticketId) {
        require(!tickets[ticketId].used, "Ticket is already used");
        
        tickets[ticketId].used = true;
        emit TicketMarkedUsed(ticketId, msg.sender);
    }

    /**
     * @dev Helper to fetch full ticket details.
     */
    function getTicket(uint256 ticketId) external view ticketExists(ticketId) returns (Ticket memory) {
        return tickets[ticketId];
    }
}
