module.exports = (sequelize, DataTypes) =>
  sequelize.define(
    'Clue',
    {
      clue_id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
      set_id: { type: DataTypes.BIGINT, allowNull: false },
      direction: { type: DataTypes.STRING(10), allowNull: false },
      start_row: { type: DataTypes.INTEGER, allowNull: false },
      start_col: { type: DataTypes.INTEGER, allowNull: false },
      clue_text: { type: DataTypes.TEXT, allowNull: false },
      answer_text: { type: DataTypes.STRING(100), allowNull: false },
      answer_length: { type: DataTypes.INTEGER, allowNull: false },
      position: { type: DataTypes.INTEGER, allowNull: false },
    },
    { tableName: 'clues', timestamps: false }
  );
