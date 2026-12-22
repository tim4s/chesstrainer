// Caro-Kann-Repertoire für Schwarz. Alle schwarzen Züge mit Stockfish 16 geprüft.
const LINIEN = [
  { id: "vor-sf3", name: "Vorstoß mit Sf3", z: "e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 g1f3 e7e6 f1e2 c6c5 c1e3 c5d4 f3d4 g8e7 e1g1 b8c6", idee: "Erst den Läufer nach f5, dann e6. Danach greifst du mit c5 das Zentrum an." },
  { id: "vor-ld3", name: "Vorstoß mit Ld3", z: "e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 f1d3 f5d3 d1d3 e7e6 g1f3 c6c5 c2c3 b8c6 e1g1 g8e7", idee: "Tausche die Läufer, dann ist dein schlechtester Stein weg. Danach kommt wieder c5." },
  { id: "vor-sc3", name: "Vorstoß mit g4", z: "e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 b1c3 e7e6 g2g4 f5g6 g1e2 c6c5 h2h4 h7h5", idee: "Weiß jagt deinen Läufer. Du gehst zurück, konterst mit c5 und stoppst die Bauern mit h5." },
  { id: "vor-h4", name: "Vorstoß mit h4", z: "e2e4 c7c6 d2d4 d7d5 e4e5 c8f5 h2h4 h7h5 f1d3 f5d3 d1d3 e7e6 g1f3 c6c5", idee: "Auf h4 antwortest du h5, sonst wird dein Läufer nach g4 und h5 eingeengt." },
  { id: "ab-sc3", name: "Abtausch mit Sc3", z: "e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 b1c3 g8f6 g1f3 b8c6 f1b5 c8g4 h2h3 g4f3 d1f3 e7e6", idee: "Entwickle Springer und Läufer, bevor du e6 spielst." },
  { id: "ab-ld3", name: "Abtausch mit Ld3", z: "e2e4 c7c6 d2d4 d7d5 e4d5 c6d5 f1d3 b8c6 c2c3 g8f6 c1f4 c8g4 d1b3 d8d7", idee: "Der Läufer geht nach g4. Auf Db3 deckst du b7 mit der Dame von d7." },
  { id: "kl-h4", name: "Hauptvariante mit h4", z: "e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 h2h4 h7h6 g1f3 b8d7 h4h5 g6h7 f1d3 h7d3 d1d3 e7e6", idee: "Auf h4 brauchst du h6, damit der Läufer das Fluchtfeld h7 hat." },
  { id: "kl-sf3", name: "Hauptvariante ruhig", z: "e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5 e4g3 f5g6 g1f3 b8d7 f1d3 e7e6 e1g1 g8f6", idee: "Schlage auf e4, entwickle den Läufer mit Tempo und dann die Springer." },
  { id: "f3", name: "Fantasie mit f3", z: "e2e4 c7c6 d2d4 d7d5 f2f3 e7e6 b1c3 f8b4 c1f4 g8e7", idee: "Mit e6 und Lb4 hältst du das Zentrum und fesselst den Springer." },
  { id: "zw-sc3", name: "Zweispringer", z: "e2e4 c7c6 g1f3 d7d5 b1c3 c8g4 h2h3 g4f3 d1f3 e7e6", idee: "Fessle den Springer, tausche ihn und stelle dann stabil mit e6 auf." },
  { id: "zw-ab", name: "Sf3 und Abtausch", z: "e2e4 c7c6 g1f3 d7d5 e4d5 c6d5 d2d4 b8c6 f1b5 g8f6 e1g1 c8g4 c2c3 e7e6", idee: "Gleiches Muster wie im Abtausch: Springer raus, Läufer nach g4, dann e6." },
  { id: "lc4", name: "Früher Läufer c4", z: "e2e4 c7c6 f1c4 d7d5 e4d5 c6d5 c4b3 b8c6 d2d4 g8f6 g1f3 c8g4 e1g1 e7e6", idee: "Mit d5 greifst du den Läufer an und nimmst dir das Zentrum." }
];
