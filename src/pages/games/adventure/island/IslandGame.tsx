import { useTranslation } from "react-i18next";
import { GameProps } from "../../types";
import { AdventureGame } from "../AdventureGame";
import { IslandStage } from "./IslandStage";
import { ISLAND_WORLDS, questionCount } from "./levels";

const IslandGame = (props: GameProps) => {
  const { t } = useTranslation("games");
  const levels = ISLAND_WORLDS.map((w) => ({
    name: t(`island.world.${w.id}`),
    colors: [w.sky[0], w.sky[1], w.hills[2]] as [string, string, string],
    questions: questionCount(w),
  }));
  return <AdventureGame {...props} gameId="island" levels={levels} Stage={IslandStage} />;
};

export default IslandGame;
