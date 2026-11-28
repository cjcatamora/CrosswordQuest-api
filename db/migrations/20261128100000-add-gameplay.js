'use strict';
const { Op } = require('sequelize');

module.exports = {
  async up(queryInterface, Sequelize) {
    // Which clue is being played now, and when the server showed it.
    await queryInterface.addColumn('game_sessions', 'current_position', {
      type: Sequelize.INTEGER,
      allowNull: true,
    });
    await queryInterface.addColumn('game_sessions', 'question_started_at', {
      type: Sequelize.DATE,
      allowNull: true,
    });

    // One row per player per clue, right or wrong.
    await queryInterface.createTable('answers', {
      answer_id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },
      session_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'game_sessions', key: 'session_id' },
        onDelete: 'CASCADE',
      },
      player_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'players', key: 'player_id' },
        onDelete: 'CASCADE',
      },
      clue_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'clues', key: 'clue_id' },
        onDelete: 'CASCADE',
      },
      submitted_answer: { type: Sequelize.STRING(100), allowNull: false },
      is_correct: { type: Sequelize.BOOLEAN, allowNull: false },
      points_awarded: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 0 },
      elapsed_ms: { type: Sequelize.INTEGER, allowNull: false },
      answered_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('now') },
    });

    await queryInterface.addConstraint('answers', {
      type: 'unique',
      name: 'answers_player_clue_unique',
      fields: ['player_id', 'clue_id'],
    });
    await queryInterface.addConstraint('answers', {
      type: 'check',
      name: 'answers_points_check',
      fields: ['points_awarded'],
      where: { points_awarded: { [Op.gte]: 0 } },
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('answers');
    await queryInterface.removeColumn('game_sessions', 'question_started_at');
    await queryInterface.removeColumn('game_sessions', 'current_position');
  },
};
