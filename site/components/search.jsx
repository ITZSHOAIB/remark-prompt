"use client";

import { useStaticSearch } from "fumadocs-core/search/client";
import {
  SearchDialog as Dialog,
  SearchDialogClose,
  SearchDialogContent,
  SearchDialogHeader,
  SearchDialogIcon,
  SearchDialogInput,
  SearchDialogList,
  SearchDialogOverlay,
} from "fumadocs-ui/components/dialog/search";
import { useSearchContext } from "fumadocs-ui/contexts/search";

export default function SearchDialog(props) {
  const search = useStaticSearch({ from: "/docs/api/search" });
  return (
    <Dialog {...search} {...props}>
      <SearchDialogOverlay />
      <SearchDialogContent>
        <SearchDialogHeader>
          <SearchDialogIcon />
          <SearchDialogInput />
          <SearchDialogClose />
        </SearchDialogHeader>
        <SearchDialogList />
      </SearchDialogContent>
    </Dialog>
  );
}

export function SearchButton() {
  const { setOpenSearch } = useSearchContext();
  return (
    <button type="button" className="find" onClick={() => setOpenSearch(true)}>
      Search
    </button>
  );
}
