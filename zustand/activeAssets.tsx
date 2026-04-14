import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

interface ActiveAssetsState {
    assets:{
        table?: string | null;
        database?: string | null;
        connection?: number | null;
    }
    setAssets: (assets: { table?: string | null; database?: string | null; connection?: number | null }) => void;
}

const useActiveAssetsStore = create<ActiveAssetsState>()(
    persist(
        (set) => ({
            assets: {
                table: null,
                database: null,
                connection: null,
            },
            setAssets: (assets) => set({ assets }),
        }),
        {
            name: 'active-assets-storage', 
            storage: createJSONStorage(() => localStorage), 
        }
    )
);

export default useActiveAssetsStore;