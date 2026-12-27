import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Image, ImageProps, View } from "react-native";

type Gate = { begin: () => () => void };
const GateCtx = createContext<Gate | null>(null);

/**
 * Keeps its children invisible until every <GatedImage> inside has loaded,
 * then reveals the whole screen in one frame. `maxMs` caps the wait so a slow
 * device or network never leaves the screen blank.
 */
export const RevealGate = ({
  children,
  maxMs = 700,
}: {
  children: React.ReactNode;
  maxMs?: number;
}) => {
  const [ready, setReady] = useState(false);
  const pending = useRef(0);
  const mounted = useRef(false);

  const check = useCallback(() => {
    if (mounted.current && pending.current <= 0) setReady(true);
  }, []);

  useEffect(() => {
    mounted.current = true;
    check();
    const timer = setTimeout(() => setReady(true), maxMs);
    return () => clearTimeout(timer);
  }, [check, maxMs]);

  const api = useMemo<Gate>(
    () => ({
      begin: () => {
        pending.current += 1;
        let done = false;
        return () => {
          if (done) return;
          done = true;
          pending.current -= 1;
          check();
        };
      },
    }),
    [check],
  );

  return (
    <GateCtx.Provider value={api}>
      <View style={{ flex: 1, opacity: ready ? 1 : 0 }}>{children}</View>
    </GateCtx.Provider>
  );
};

/** Drop-in RN <Image> that reports load to the nearest RevealGate. */
export const GatedImage = (props: ImageProps) => {
  const gate = useContext(GateCtx);
  const end = useRef<(() => void) | null>(null);

  useEffect(() => {
    end.current = gate ? gate.begin() : null;
    return () => end.current?.();
  }, [gate]);

  return (
    <Image
      {...props}
      onLoadEnd={() => {
        end.current?.();
        props.onLoadEnd?.();
      }}
    />
  );
};
