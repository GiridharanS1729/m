import { create } from "zustand";
import api from "../api/client";

export const useSitesStore = create((set, get) => ({
  sites: [],
  stats: null,
  loading: false,
  selectedSite: null,
  versions: [],
  files: [],
  fetchSites: async () => {
    set({ loading: true });
    try {
      const { data } = await api.get("/api/sites");
      set({ sites: data.sites || [], stats: data.stats || null, loading: false });
    } catch (error) {
      set({ loading: false });
      throw error;
    }
  },
  fetchSite: async (slug) => {
    const { data } = await api.get(`/api/sites/${slug}`);
    set({ selectedSite: data.site });
    return data.site;
  },
  deleteSite: async (slug) => {
    await api.delete(`/api/sites/${slug}`);
    set({ sites: get().sites.filter((site) => site.slug !== slug) });
  },
  fetchVersions: async (slug) => {
    const { data } = await api.get(`/api/sites/${slug}/versions`);
    set({ versions: data.versions || [] });
  },
  rollback: async (slug, version) => {
    await api.post(`/api/sites/${slug}/rollback`, { version });
    await get().fetchSite(slug);
    await get().fetchVersions(slug);
  },
  publish: async (slug) => {
    const { data } = await api.post(`/api/sites/${slug}/publish`);
    await get().fetchSite(slug);
    await get().fetchVersions(slug);
    return data;
  },
  fetchFiles: async (slug) => {
    const { data } = await api.get(`/api/sites/${slug}/files`);
    set({ files: data.files || [] });
    return data.files || [];
  },
}));
