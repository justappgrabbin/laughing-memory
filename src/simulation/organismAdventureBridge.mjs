// Additive host boundary. The existing adventure owns chart authorization;
// the recovered Organism owns its existing DynamicSwarm and numerical metabolism.
// Contracts are explicitly authored by the host, not derived from chart symbolism.
import {createAdventureBridge} from './adventureBridge.mjs';
import {Organism, FOODS} from '../../integrations/synthia-living-organism-dec11/organism.mjs';

const key = (sceneId, choiceId) => JSON.stringify([sceneId, choiceId]);
function validateEvents(events) {
  if (!Array.isArray(events) || events.length < 1 || events.length > 8) throw Error('One to eight body events required');
  return events.map(e => {
    if (e?.type === 'feed' && Object.hasOwn(FOODS, e.food)) return {type:'feed', food:e.food};
    if (e?.type === 'step' || e?.type === 'rest') return {type:e.type};
    throw Error('Unsupported body event');
  });
}

export function createOrganismAdventure({initialState, rules, scenes, bodyContracts = []}) {
  const bridge = createAdventureBridge({initialState, rules, scenes});
  const contracts = new Map();
  for (const {sceneId, choiceId, events} of bodyContracts) {
    if (!scenes.some(s => s.id === sceneId && s.choices.some(c => c.id === choiceId))) throw Error('Unknown scene or choice in body contract');
    const k = key(sceneId, choiceId);
    if (contracts.has(k)) throw Error('Duplicate body contract');
    contracts.set(k, validateEvents(events));
  }
  let organism = new Organism();
  const body = () => organism.snapshot();
  function choose(args) {
    const sceneId = bridge.snapshot().currentScene;
    const contract = contracts.get(key(sceneId, args.choiceId));
    const beforeAdventure = bridge.save();
    const beforeBody = organism.export();
    const outcome = bridge.choose(args);
    if (!outcome.applied || !contract) return {...outcome, body:body(), bodyReceipt:null};
    try {
      const effects = contract.map(e => organism.dispatch(e));
      return {...outcome, body:body(), bodyReceipt:{
        adventureTick:outcome.event.tick, sceneId, choiceId:args.choiceId,
        fromBodyTick:beforeBody.snapshot.tick, toBodyTick:body().tick,
        effects:structuredClone(effects)
      }};
    } catch (err) {
      bridge.load(beforeAdventure);
      organism = Organism.restore(beforeBody);
      throw err;
    }
  }
  // Host persistence only. Do not expose this private journal to peer agents.
  function save() { return JSON.stringify({version:1, adventure:bridge.save(), organism:organism.export()}); }
  function load(serialized) {
    const saved = JSON.parse(serialized);
    if (saved.version !== 1) throw Error('Unknown host snapshot version');
    const candidate = Organism.restore(saved.organism);
    bridge.load(saved.adventure);
    organism = candidate;
    return snapshot();
  }
  function snapshot() { return {adventure:bridge.snapshot(), body:body()}; }
  return {choose, snapshot, save, load};
}
