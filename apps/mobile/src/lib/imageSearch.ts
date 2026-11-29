import * as ImageManipulator from "expo-image-manipulator";
import { router } from "expo-router";
import { Alert } from "react-native";

/**
 * Shared plumbing for "search by photo". Camera buttons open /image-search
 * (live camera + gallery sheet); once a photo is chosen it is compressed to a
 * small JPEG (~40-80KB), stashed here, and /visual-search uploads it.
 */

let pendingImage: string | null = null;
let pendingSelectUri: string | null = null;

// Non-destructive so StrictMode double-renders in dev read the same value.
export const getPendingSearchImage = (): string | null => pendingImage;
export const getPendingSelectUri = (): string | null => pendingSelectUri;

export const compressForSearch = async (
  uri: string,
): Promise<string | null> => {
  try {
    const res = await ImageManipulator.manipulateAsync(
      uri,
      [{ resize: { width: 640 } }],
      {
        compress: 0.65,
        format: ImageManipulator.SaveFormat.JPEG,
        base64: true,
      },
    );
    return res.base64 ?? null;
  } catch {
    return null;
  }
};

// Image search is temporarily disabled — keep the entry points wired but inert.
export const startImageSearch = () =>
  Alert.alert("Coming soon", "Image search isn't available yet.");

/** Stash the picked/captured photo and open the "Select area" screen. */
export const openItemSelector = (uri: string) => {
  pendingSelectUri = uri;
  router.push("/select-item");
};

/** Compress a picked/captured photo and go to the results screen. */
export const submitSearchPhoto = async (uri: string): Promise<boolean> => {
  const base64 = await compressForSearch(uri);
  if (!base64) {
    Alert.alert("Couldn't read photo", "Try a different image.");
    return false;
  }
  pendingImage = base64;
  router.replace("/visual-search");
  return true;
};
