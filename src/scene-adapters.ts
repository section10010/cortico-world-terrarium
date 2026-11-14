import { cropRounds } from './garden.ts';
import { capacity, type DevelopmentState } from './progression.ts';
import { daylight, flowerStage, hasSeedHead, type SoilCell } from './habitat.ts';
import { isFlying } from './flight.ts';
import { aquaticFlower } from './aquatic-habitat.ts';
import type { AquariumFrame } from './aquarium.ts';
import type { EggState, NestState, LandFood, PlantState } from './state.ts';

/** Shared by the interactive panel and the local static poster. No DOM or animation. */
export interface SceneState extends DevelopmentState {
  decorations?: import('./garden.ts').GardenState['decorations'];
  litter?: import('./garden.ts').GardenState['litter'];
  economy?: import('./merchant.ts').Economy;
  phase: 'day' | 'night'; soil?: SoilCell[]; eggs?: EggState[]; nests?: NestState[]; food?: LandFood[];
  webs?: import('./state.ts').SpiderWeb[];
  plants: Array<{ id: string; species: string; x: number; y: number; moisture: number; growthHours?: number; stage: number; dry: boolean; health: number; leafDamage?: number; pollination?: number; fruitGrowthHours?: number; harvestRounds?: number }>;
  seeds: Array<{ id: string; species: string; x: number; y: number }>;
  bugs: Array<{ id: string; species: string; x: number; y: number; carrying?: number; role?: 'queen' | 'worker'; inside?: import('./colony.ts').NestPosition; energy?: number; hunger?: number }>;
  items: Array<{ id: 'coin' | 'pebble'; x: number; y: number }>;
}

export function landScene(state: SceneState) {
  return { decorations: state.decorations, litter: state.litter, economy: state.economy ? { pots: state.economy.pots } : undefined, phase: state.phase, gridSize: capacity(state).size, facilities: state.facilities, eggs: state.eggs, nests: state.nests?.map(n => ({ ...n, foodCapacity: n.depth * 20 })), food: state.food, webs: state.webs, seeds: state.seeds, items: state.items, soil: state.soil?.map(cell => ({ ...cell, daylight: daylight(state, cell.x, cell.y) })), plants: state.plants.map(p => ({ ...p, fruitReady: cropRounds(p as PlantState) > (p.harvestRounds ?? 0), flower: flowerStage(p), seedHead: hasSeedHead(p) })), bugs: state.bugs.map(b => ({ ...b, flying: isFlying(b.species) })) };
}

export function waterScene(state: AquariumFrame) {
  return { phase: state.phase, gridSize: capacity(state).size, facilities: state.facilities, oxygen: state.oxygen, cleanliness: state.cleanliness, plants: state.plants.map(p => ({ ...p, flower: aquaticFlower(p) })), fish: state.fish, eggs: state.eggs, food: state.food };
}
