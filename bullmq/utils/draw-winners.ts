import { Injectable, BadRequestException } from "@nestjs/common";

@Injectable()
export class RaffleWinnerSelector {
  /**
   * Randomly selects unique winning ticket numbers.
   * @param totalTickets Total number of tickets issued.
   * @param winnersQuantity Number of winners to select.
   * @returns Array of unique ticket numbers.
   */
  public drawWinners(totalTickets = 1, winnersQuantity = 1): number[] {
    const allTicketNumbers = Array.from(
      { length: totalTickets },
      (_, i) => i + 1
    );
    for (let i = allTicketNumbers.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [allTicketNumbers[i], allTicketNumbers[j]] = [
        allTicketNumbers[j],
        allTicketNumbers[i],
      ];
    }

    return allTicketNumbers.slice(0, winnersQuantity);
  }
}
