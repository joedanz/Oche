// ABOUTME: Tests for stats export utility functions (CSV and PDF generation).
// ABOUTME: Validates standings and player stats export formatting.

import { afterEach, describe, it, expect, vi } from "vitest";
import { jsPDF } from "jspdf";
import {
  standingsToCsv,
  playerStatsToCsv,
  standingsToPdf,
  playerStatsToPdf,
} from "./statsExport";

describe("standingsToCsv", () => {
  it("generates CSV with headers and data rows", () => {
    const standings = [
      { rank: 1, teamName: "Aces", matchPoints: 10, gameWins: 8, totalRunsScored: 200, plusMinus: 50 },
      { rank: 2, teamName: "Kings", matchPoints: 7, gameWins: 5, totalRunsScored: 150, plusMinus: -10 },
    ];
    const csv = standingsToCsv(standings, "Fall 2025", "Division A");
    expect(csv).toContain("Rank,Team,Match Points,Game Wins,Runs,+/-");
    expect(csv).toContain("1,Aces,10,8,200,50");
    expect(csv).toContain("2,Kings,7,5,150,-10");
  });

  it("includes season and division context", () => {
    const csv = standingsToCsv([], "Fall 2025", "Division A");
    expect(csv).toContain("Season: Fall 2025");
    expect(csv).toContain("Division: Division A");
  });

  it("handles empty standings", () => {
    const csv = standingsToCsv([], "Fall 2025", "All Divisions");
    expect(csv).toContain("Rank,Team,Match Points,Game Wins,Runs,+/-");
  });

  it("escapes commas in team names", () => {
    const standings = [
      { rank: 1, teamName: "Aces, Inc.", matchPoints: 10, gameWins: 8, totalRunsScored: 200, plusMinus: 50 },
    ];
    const csv = standingsToCsv(standings, "Fall 2025", "All");
    expect(csv).toContain('"Aces, Inc."');
  });
});

describe("playerStatsToCsv", () => {
  it("generates CSV with player stats headers and rows", () => {
    const stats = [
      { playerName: "Alice", teamName: "Aces", average: 5.5, totalPlus: 55, totalMinus: 30, plusMinus: 25, highInnings: 3, wins: 8, losses: 2, gamesPlayed: 10 },
      { playerName: "Bob", teamName: "Kings", average: 4.2, totalPlus: 42, totalMinus: 38, plusMinus: 4, highInnings: 1, wins: 5, losses: 5, gamesPlayed: 10 },
    ];
    const csv = playerStatsToCsv(stats, "Fall 2025");
    expect(csv).toContain("Player,Team,Average,Plus,Minus,+/-,High Innings,Wins,Losses,Games");
    expect(csv).toContain("Alice,Aces,5.5,55,30,25,3,8,2,10");
    expect(csv).toContain("Bob,Kings,4.2,42,38,4,1,5,5,10");
  });

  it("includes season context", () => {
    const csv = playerStatsToCsv([], "Fall 2025");
    expect(csv).toContain("Season: Fall 2025");
  });
});

describe("PDF exports", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // jsPDF puts its methods on each document, so the download is caught through its plugin API.
  function catchDownload() {
    const saved: { name: string; content: string }[] = [];
    const api = jsPDF.API as unknown as { events: [string, (this: jsPDF) => void][] };
    const hook: [string, (this: jsPDF) => void] = ["initialized", function () {
      this.save = ((name: string) => {
        saved.push({ name, content: this.output() });
        return this;
      }) as jsPDF["save"];
    }];
    api.events.push(hook);
    return { saved, stop: () => api.events.splice(api.events.indexOf(hook), 1) };
  }

  it("saves the standings table", async () => {
    const { saved, stop } = catchDownload();
    try {
      await standingsToPdf(
        [{ rank: 1, teamName: "Aces", matchPoints: 10, gameWins: 8, totalRunsScored: 200, plusMinus: 50 }],
        "Fall 2025",
        "Division A",
      );
      expect(saved.map((s) => s.name)).toEqual(["standings.pdf"]);
      expect(saved[0].content).toContain("(Match Points)");
      expect(saved[0].content).toContain("(Aces)");
    } finally {
      stop();
    }
  });

  it("saves the player stats table", async () => {
    const { saved, stop } = catchDownload();
    try {
      await playerStatsToPdf(
        [{ playerName: "Alice", teamName: "Aces", average: 5.5, totalPlus: 55, totalMinus: 30, plusMinus: 25, highInnings: 3, wins: 8, losses: 2, gamesPlayed: 10 }],
        "Fall 2025",
      );
      expect(saved.map((s) => s.name)).toEqual(["player-stats.pdf"]);
      expect(saved[0].content).toContain("(Alice)");
    } finally {
      stop();
    }
  });
});
