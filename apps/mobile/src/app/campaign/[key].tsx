import { useLocalSearchParams } from "expo-router";
import { CampaignScreen } from "../../components/CampaignScreen";

export default function CampaignRoute() {
  const { key } = useLocalSearchParams<{ key: string }>();
  return <CampaignScreen flagKey={String(key ?? "default")} />;
}
