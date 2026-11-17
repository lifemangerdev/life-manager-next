'use client';
import { createContext } from 'react';
export const NavCtx = createContext<(tab: string, sub: string) => void>(() => {});
