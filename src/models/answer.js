module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Answer',
    {
      answer_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
      session_id: { type: DataTypes.BIGINT, allowNull: false },
      player_id: { type: DataTypes.BIGINT, allowNull: false },
      clue_id: { type: DataTypes.BIGINT, allowNull: false },
      submitted_answer: { type: DataTypes.STRING(100), allowNull: false },
      is_correct: { type: DataTypes.BOOLEAN, allowNull: false },
      points_awarded: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      elapsed_ms: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'answers', timestamps: true, createdAt: 'answered_at', updatedAt: false }
  );
