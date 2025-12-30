# Risk Legacy

This project is a virtual implementation of the board game "Risk Legacy". A description of the game is provided in the 'About the Game' section.

The goal of this project is to define a system where players and AI can play in game lobbies together. It'll have a standalone game server which exposes and API to get game state and make moves for authenticated players (which might be human or AI).

Two things that make Risk Legacy a unique board game is that the game board is mutable and new rules are unlocked as packs through play that overwrite older ones. We'll need to support both these things in our implementation.

## Tech Stack

This project is supposed to be setup as a Bun monorepo with multiple packages.

### server

The server packages is in charge of user authentication (email:password), allowing them to create and joinig lobbies, selecting lobby configurations (which maps or packs to allow), etc. It'll also be in charge of saving game state, validating each move, and otherwise providing game information via api to any player in the game. It'll manage unlocking of new rules and other unlocks and maintaing current rule system for move validation.

Assets for rule unlocks, images, and game board variations can be found in @assets/

It should also feature a chat system for players in a lobby to chat with each other.

We'll use a Bun for the server with Bun's native WebSocket library feeding realtime updates to connected clients. Storage of data will be in Postgres DB (setup a docker container for local development) using the latest Prisma package (7.2.0).

### client-web

This package will use Svelte 5 + Pixi JS 8.x.x to have a virtual tabletop and login system for players to be able to connect and play the game. It'll allow users to drag and drop troops, roll dice for combat, and do all other various moves that are defined on their turn.

### client-ai

This is a headless client which we will develop later to develop a harness for various AI models to consume the game state and make moves using the API. It'll feature RAG so the AI models will remember which players did what moves in previous games to allow them to react in "emotional" ways, not just rational ones.

## About the Game

Risk Legacy represents what is if not a new, at least a rare concept to boardgaming: campaigning. At its core, the game, particularly at first, plays much like regular Risk with a few changes. Players control countries or regions on a map of the world, and through simple combat (with players rolling dice to determine who loses units in each battle) they try to eliminate all opponents from the game board or control a certain number of "red stars", otherwise known as victory points (VPs).

What's different is that Risk Legacy' changes over time based on the outcome of each game and the various choices made by players. In each game, players choose one of five factions; each faction has uniquely shaped pieces, and more importantly, different rules. At the start of the first game, each of these factions gains the ability to break one minor rule, such as the ability to move troops at any time during your turn, as opposed to only at the end.

What makes this game unique is that when powers are chosen, players must choose one of their faction's two powers, affix that power's sticker to their faction card, then destroy the card that has the other rule on it – and by destroy, the rules mean what they say: "If a card is DESTROYED, it is removed from the game permanently. Rip it up. Throw it in the trash." This key concept permeates through the game. Some things you do in a game will affect it temporarily, while others will affect it permanently. These changes may include boosting the resources of a country (for recruiting troops in lieu of the older "match three symbols" style of recruiting), adding bonuses or penalties to defending die rolls to countries, or adding permanent continent troop bonuses that may affect all players.

The rule book itself is also designed to change as the game continues, with blocks of blank space on the pages to allow for rules additions or changes. Entire sections of rules will not take effect until later in the game. The game box contains different sealed packages and compartments, each with a written condition for opening. The rule book indicates that these contain the rule additions, additional faction powers, and other things that should not be discussed here for spoiler protection.

The winner of each of the first 15 games receives a "major bonus," such as founding a major city (which only he will be allowed to start on in future games), deleting a permanent modifier from the board, destroying a country card (preventing it from providing any resources towards purchasing troops in future games), changing a continent troop bonus, or naming a continent, which gives that player a troop bonus in future games. Players who did not win but were not eliminated are allowed to make minor changes to the world, such as founding a minor city or adding resources to a country.
