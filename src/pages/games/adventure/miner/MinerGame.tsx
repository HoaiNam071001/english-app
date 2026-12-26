import { useTranslation } from "react-i18next";
import { GameProps } from "../../types";
import { AdventureGame } from "../AdventureGame";
import { MinerStage } from "./MinerStage";
import { MINER_WORLDS } from "./worlds";

const MinerGame = (props: GameProps) => {
  const { t } = useTranslation("games");
  const levels = MINER_WORLDS.map((w) => ({
    name: t(`miner.world.${w.id}`),
    colors: [w.sky[0], w.ore[0], w.soil[1]] as [string, string, string],
    questions: w.questions,
  }));
  return <AdventureGame {...props} gameId="miner" levels={levels} Stage={MinerStage} />;
};

export default MinerGame;
