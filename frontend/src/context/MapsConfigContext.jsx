import { createContext, useContext } from 'react';

export const MapsConfigContext = createContext({ hasApiKey: false });

export function useMapsConfig() {
  return useContext(MapsConfigContext);
}
