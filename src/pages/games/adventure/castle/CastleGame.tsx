import { useTranslation } from "react-i18next";
import { GameProps } from "../../types";
import { AdventureGame } from "../AdventureGame";
import { CastleStage } from "./CastleStage";
import { CASTLE_WORLDS } from "./worlds";

const CastleGame = (props: GameProps) => {
  const { t } = useTranslation("games");
  const levels = CASTLE_WORLDS.map((w) => ({
    name: t(`castle.world.${w.id}`),
    colors: [w.sky[0], w.sky[1], w.ground[0]] as [string, string, string],
    questions: w.questions,
  }));
  return <AdventureGame {...props} gameId="castle" levels={levels} Stage={CastleStage} />;
};

export default CastleGame;
