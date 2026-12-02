# Mill Nine

A classic **Nine Men's Morris** tabletop prototype versus a tactical AI built for the **Web Genre Lab**.

## Core Loop Tested

- **Genre 12 (Board / Tabletop)**: Tests whether full Nine Men's Morris rules (placing, sliding, flying at 3 pieces, forming mills, mill-protected captures, blocked-move wins, and draw rules) paired with a fast tactical solo AI create a crisp, engaging tabletop match on desktop and mobile.
- **Explicit Scope Boundary**: This prototype tests **solo play against a legal tactical AI** on a single standard board. It does **not** include online multiplayer rooms, live matchmaking, Elo ladders, or chat.
- This is a **Web Genre Lab prototype**, not a full commercial product.

## How to Play

- **Goal**: Form **mills** (3 of your pieces in a straight line) to capture opponent pieces. Reduce the AI to fewer than 3 pieces or leave it with no legal moves to win.
- **Phase 1 — Place**: Take turns tapping/clicking any empty highlighted intersection to place your 9 gold pieces.
- **Phase 2 — Move**: Once all 9 pieces are placed, tap one of your pieces, then tap an adjacent empty spot to slide it.
- **Phase 3 — Fly**: When down to exactly 3 pieces, you may fly any piece to any empty spot on the board.
- **Capture**: Forming a mill lets you tap a glowing red opponent piece to remove it (pieces inside an enemy mill are protected unless all enemy pieces are in mills).

## 中文简介

这是 **Web Genre Lab** 的经典桌面棋类原型（九子直棋 / Nine Men's Morris），完整实现了落子、走子、三子飞棋、成三吃子（含成三保护规则）、困毙判负与和棋判定，并内置合法战术 AI，用于验证单机棋类对弈乐趣，**不验证**联机房间或天梯匹配。
