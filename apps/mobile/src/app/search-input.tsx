import { router } from "expo-router";
import React from "react";
import { SearchOverlay } from "../components/SearchOverlay";

export default function SearchInputScreen() {
  return <SearchOverlay onClose={() => router.back()} />;
}
