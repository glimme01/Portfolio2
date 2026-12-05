// src/data/linksData.js
// Andere Seiten von Moritz (und Games von noahbth) für den Lobby-Abschnitt "Mehr von mir"

export const LINKS_DATA = [
  {
    id: 'counter',
    title: 'Silvester-Countdown',
    url: 'https://counter.moritzfreund.de',
    host: 'counter.moritzfreund.de',
    preview: '/previews/counter.jpg',
    description: 'Tage, Stunden und Minuten bis Silvester, darunter wie viel vom Jahr schon rum ist.',
    notes: [],
    tags: ['silvester', 'countdown', 'neujahr', 'counter', 'timer'],
  },
  {
    id: 'havoc',
    title: 'Havoc Client',
    url: 'https://havocclient.net/',
    host: 'havocclient.net',
    preview: '/previews/havoc.jpg',
    description: 'Mein kostenloser Fabric-Client für Minecraft: Combat, Automation, eigene Skies, HUD und Cosmetics. Download über den Discord.',
    notes: [],
    tags: ['minecraft', 'client', 'fabric', 'mod', 'havoc'],
  },
  {
    id: 'taskrush',
    title: 'TASK RUSH',
    url: 'https://taskrush.moritzfreund.de',
    host: 'taskrush.moritzfreund.de',
    preview: '/previews/taskrush.jpg',
    description: '3D-Multiplayer-Open-World im Comic-Stil. Charakter bauen und mit Freunden Task City übernehmen.',
    notes: ['Beta', 'nur PC'],
    tags: ['taskrush', 'spiel', 'game', 'multiplayer', '3d', 'open world'],
  },
  {
    id: 'noahbth',
    title: 'Games von noahbth',
    url: 'https://noahbth.itch.io',
    host: 'noahbth.itch.io',
    // Die itch-Seite hat keine Coverbilder, deshalb zeigt die Vorschau die Spiele selbst
    games: ['Wurstflucht', 'Steckbahn', 'The Auction', 'Der Spieleabend', 'Duell der Wege', 'ELEMENTAR'],
    description: 'Browser-Games auf itch.io, die meisten für mehrere Leute gleichzeitig: Koop-Wurstrennen, Live-Auktion, Poker-Abend.',
    notes: [],
    tags: ['games', 'spiele', 'itch', 'noah', 'browser', 'multiplayer'],
  },
];
