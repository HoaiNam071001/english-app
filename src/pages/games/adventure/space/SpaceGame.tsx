import { useTranslation } from "react-i18next";
import { GameProps } from "../../types";
import { AdventureGame } from "../AdventureGame";
import { SpaceStage } from "./SpaceStage";
import { SPACE_WORLDS } from "./worlds";

const SpaceGame = (props: GameProps) => {
  const { t } = useTranslation("games");
  const levels = SPACE_WORLDS.map((w) => ({
    name: t(`space.world.${w.id}`),
    colors: [w.sky, w.horizon, w.ground] as [string, string, string],
    questions: w.questions,
  }));
  return <AdventureGame {...props} gameId="space" levels={levels} Stage={SpaceStage} />;
};

export default SpaceGame;
