import { useTranslation } from "react-i18next";
import { GameProps } from "../../types";
import { AdventureGame } from "../AdventureGame";
import { UfoStage } from "./UfoStage";
import { UFO_WORLDS } from "./worlds";

const UfoGame = (props: GameProps) => {
  const { t } = useTranslation("games");
  const levels = UFO_WORLDS.map((w) => ({
    name: t(`ufo.world.${w.id}`),
    colors: [w.sky, w.horizon, w.ground] as [string, string, string],
    questions: w.questions,
  }));
  return <AdventureGame {...props} gameId="ufo" levels={levels} Stage={UfoStage} />;
};

export default UfoGame;
