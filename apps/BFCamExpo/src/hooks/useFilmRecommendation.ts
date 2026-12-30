import {useCallback, useLayoutEffect, useRef, useState} from 'react';
import {createFilmTracker, recommendStock, type FilmScene} from '../filters/filmRecommendation';
import type {GrayImage} from '../utils/geometryComposition';

export function useFilmRecommendation(active: boolean, front: boolean, flash: boolean, session = '') {
  const [hidden, setHidden] = useState(false);
  useLayoutEffect(() => setHidden(false), [session]);
  const [films, setFilms] = useState<{name: string; strength: number}[]>([]);
  const track = useRef(createFilmTracker());
  const scene = useRef<FilmScene>({people: 0, labels: []});
  const lighting = useRef({front, flash, hidden});
  useLayoutEffect(() => { lighting.current = {front, flash, hidden}; }, [front, flash, hidden]);
  useLayoutEffect(() => {
    if (!active) {
      setHidden(false);
      track.current = createFilmTracker();
      scene.current = {people: 0, labels: []};
      setFilms(previous => previous.length ? [] : previous);
    }
  }, [active]);

  const observeFilm = useCallback((frame: GrayImage | null, now: number, people?: number) => {
    if (people != null) scene.current.people = people;
    if (lighting.current.hidden || !frame?.filmLight) return;
    const next = recommendStock(frame.filmLight, scene.current, lighting.current.front, lighting.current.flash);
    const result = track.current(next, now);
    if (result) setFilms(result);
  }, []);
  return {films, showFilms: active && !hidden, hideFilms: () => { if (active) setHidden(true); }, filmScene: scene, observeFilm};
}
