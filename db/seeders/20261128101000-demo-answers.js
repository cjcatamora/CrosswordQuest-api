'use strict';

// The demo finished game (482913) was seeded before answers existed.
// "Completed" now means "answered every clue", so give Ana, Ben and Carlo
// one answer for each clue. Dante left early and has none.
const JOIN_CODE = '482913';

module.exports = {
  async up(queryInterface) {
    const q = async (sql) => (await queryInterface.sequelize.query(sql))[0];
    const [session] = await q(`SELECT session_id, set_id FROM game_sessions WHERE join_code = '${JOIN_CODE}'`);
    if (!session) return;

    const clues = await q(`SELECT clue_id, answer_text FROM clues WHERE set_id = ${session.set_id}`);
    const players = await q(`SELECT player_id, nickname FROM players WHERE session_id = ${session.session_id}`);

    // Who solved which word (same as solved_words in the demo game): 65 points each.
    const solved = { Ana: ['RIZAL', 'LUZON'], Ben: ['RIVER'], Carlo: ['RESIN'] };
    const rows = [];
    for (const player of players) {
      if (!solved[player.nickname]) continue;
      for (const clue of clues) {
        const correct = solved[player.nickname].includes(clue.answer_text);
        rows.push({
          session_id: session.session_id,
          player_id: player.player_id,
          clue_id: clue.clue_id,
          submitted_answer: correct ? clue.answer_text : 'WRONG',
          is_correct: correct,
          points_awarded: correct ? 65 : 0,
          elapsed_ms: 5000,
          answered_at: new Date('2026-10-14T09:05:00Z'),
        });
      }
    }
    if (rows.length) await queryInterface.bulkInsert('answers', rows);
  },

  async down(queryInterface) {
    await queryInterface.sequelize.query(
      `DELETE FROM answers WHERE session_id IN (SELECT session_id FROM game_sessions WHERE join_code = '${JOIN_CODE}')`
    );
  },
};
