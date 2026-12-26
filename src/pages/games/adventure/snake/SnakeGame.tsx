import { useTranslation } from "react-i18next";
import { GameProps } from "../../types";
import { AdventureGame } from "../AdventureGame";
import { SnakeStage } from "./SnakeStage";
import { SNAKE_WORLDS } from "./worlds";

const SnakeGame = (props: GameProps) => {
  const { t } = useTranslation("games");
  const levels = SNAKE_WORLDS.map((w) => ({
    name: t(`snake.world.${w.id}`),
    colors: [w.frame, w.field[0], w.snake[0]] as [string, string, string],
    questions: w.questions,
  }));
  return <AdventureGame {...props} gameId="snake" levels={levels} Stage={SnakeStage} />;
};

export default SnakeGame;
