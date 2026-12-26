import { useTranslation } from "react-i18next";
import { GameProps } from "../../types";
import { AdventureGame } from "../AdventureGame";
import { PenaltyStage } from "./PenaltyStage";
import { PENALTY_WORLDS } from "./worlds";

const PenaltyGame = (props: GameProps) => {
  const { t } = useTranslation("games");
  const levels = PENALTY_WORLDS.map((w) => ({
    name: t(`penalty.world.${w.id}`),
    colors: [w.sky, w.horizon, w.grass[0]] as [string, string, string],
    questions: w.questions,
  }));
  return <AdventureGame {...props} gameId="penalty" levels={levels} Stage={PenaltyStage} />;
};

export default PenaltyGame;
