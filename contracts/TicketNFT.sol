// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract TicketNFT is ERC721, Ownable {
    using Counters for Counters.Counter;
    Counters.Counter private _tokenIds;

    struct TicketMetadata {
        uint256 eventId;
        bool isUsed;
        string eventName;
        uint256 eventDate;
    }

    mapping(uint256 => TicketMetadata) public ticketDetails;

    event TicketMinted(address indexed owner, uint256 indexed tokenId, uint256 eventId);
    event TicketUsed(uint256 indexed tokenId);

    constructor() ERC721("EventTicket", "TKT") {}

    function mintTicket(
        address to,
        uint256 eventId,
        string memory eventName,
        uint256 eventDate
    ) public onlyOwner returns (uint256) {
        _tokenIds.increment();
        uint256 newItemId = _tokenIds.current();
        _mint(to, newItemId);

        ticketDetails[newItemId] = TicketMetadata({
            eventId: eventId,
            isUsed: false,
            eventName: eventName,
            eventDate: eventDate
        });

        emit TicketMinted(to, newItemId, eventId);
        return newItemId;
    }

    function useTicket(uint256 tokenId) public {
        require(ownerOf(tokenId) == msg.sender || isApprovedForAll(ownerOf(tokenId), msg.sender), "Not authorized");
        require(!ticketDetails[tokenId].isUsed, "Ticket already used");
        
        ticketDetails[tokenId].isUsed = true;
        emit TicketUsed(tokenId);
    }

    function getTicketDetails(uint256 tokenId) public view returns (TicketMetadata memory) {
        require(_exists(tokenId), "Ticket does not exist");
        return ticketDetails[tokenId];
    }
}
