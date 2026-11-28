'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.addColumn('question_sets', 'cover_url', {
      type: Sequelize.STRING(255),
      allowNull: true,
    });

    await queryInterface.addColumn('clues', 'position', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });

    await queryInterface.sequelize.query(`
      WITH ranked_clues AS (
        SELECT clue_id, ROW_NUMBER() OVER (PARTITION BY set_id ORDER BY clue_id) AS position
        FROM clues
      )
      UPDATE clues
      SET position = ranked_clues.position
      FROM ranked_clues
      WHERE clues.clue_id = ranked_clues.clue_id
    `);

    await queryInterface.changeColumn('clues', 'position', {
      type: Sequelize.INTEGER,
      allowNull: false,
    });
    await queryInterface.addConstraint('clues', {
      type: 'unique',
      name: 'clues_set_position_unique',
      fields: ['set_id', 'position'],
    });
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint('clues', 'clues_set_position_unique');
    await queryInterface.removeColumn('clues', 'position');
    await queryInterface.removeColumn('question_sets', 'cover_url');
  },
};
