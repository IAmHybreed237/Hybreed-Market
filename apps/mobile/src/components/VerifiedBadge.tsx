import { Image } from "expo-image";
import React from "react";

const badge = require("../../assets/img/verified-badge.png");

/**
 * Verified seller mark — the blue check rosette shown next to sellers the
 * platform has a direct relationship with (seller.is_premium).
 */
const VerifiedBadge = ({ size = 16 }: { size?: number }) => (
  <Image
    source={badge}
    style={{ width: size, height: size }}
    contentFit="contain"
  />
);

export default VerifiedBadge;
