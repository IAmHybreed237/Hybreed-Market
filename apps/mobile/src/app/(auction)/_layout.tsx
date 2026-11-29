import { Stack, usePathname } from "expo-router";
import React, { useEffect, useState } from "react";
import { View } from "react-native";
import {
  AuctionTabBar,
  type AuctionTab,
} from "../../components/AuctionTabBar";
import { listMyBids } from "../../lib/data";

/**
 * Shared layout for the auction tab screens. The footer lives here so it
 * stays mounted while /auctions and /my-bids swap underneath it — same
 * idea as the main (tabs) navigator's bar.
 */
export default function AuctionGroupLayout() {
  const pathname = usePathname();
  const active: AuctionTab = pathname.startsWith("/my-bids")
    ? "bids"
    : "auctions";

  const [outbid, setOutbid] = useState(0);
  useEffect(() => {
    let alive = true;
    listMyBids().then(bids => {
      if (!alive || !bids) return;
      setOutbid(bids.filter(b => b.state === "outbid").length);
    });
    return () => {
      alive = false;
    };
  }, [pathname]);

  return (
    <View style={{ flex: 1 }}>
      <Stack
        screenOptions={{ headerShown: false, animation: "none" }}
      />
      <AuctionTabBar active={active} badge={{ bids: outbid }} />
    </View>
  );
}
