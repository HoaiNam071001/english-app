import { useTranslation } from "react-i18next";
import { GameProps } from "../../types";
import { AdventureGame } from "../AdventureGame";
import { TowerStage } from "./TowerStage";
import { TOWER_WORLDS } from "./worlds";

const TowerGame = (props: GameProps) => {
  const { t } = useTranslation("games");
  const levels = TOWER_WORLDS.map((w) => ({
    name: t(`tower.world.${w.id}`),
    colors: [w.sky, w.horizon, w.island] as [string, string, string],
    questions: w.questions,
  }));
  return <AdventureGame {...props} gameId="tower" levels={levels} Stage={TowerStage} />;
};

export default TowerGame;
