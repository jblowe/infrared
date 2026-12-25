"""Collection configuration model (pydantic v2).

A collection profile is plain data: branding, Solr coordinates, display
defaults, and a set of *views*. A view is an ordered list of ``{solr, label}``
entries — order is UI order, and duplication across views is fine. There is no
field registry; whatever Solr field a view names is what it uses.
"""
from __future__ import annotations

from pydantic import BaseModel, ConfigDict, field_validator

# Canonical view names. SEARCH = search-box fields, FACETS = sidebar facets,
# LIST/TABLE/GALLERY/FULL = result display modes.
VIEW_NAMES = ("search", "facets", "list", "table", "gallery", "full")


class ViewEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")

    solr: str
    label: str


class Site(BaseModel):
    model_config = ConfigDict(extra="forbid")

    title: str
    banner: str = ""
    citation: str = ""
    logo: str = ""
    # Browser-tab icon, a file under static/images/. Empty = the shared
    # static/images/favicon.ico.
    favicon: str = ""
    banner_color: str = ""
    secondary_color: str = ""
    navbar_color: str = ""  # navbar background; falls back to banner_color
    navbar: str = "navbar-light"


class Solr(BaseModel):
    model_config = ConfigDict(extra="forbid")

    server: str = "http://localhost:8983"
    core: str
    # Catch-all field searched when the user picks "Select…" (any field) in the
    # search bar, and used as the /suggest fallback. Most cores copy everything
    # into ``text``; others (e.g. Blacklight 9's ``all_text_timv``) differ.
    default_field: str = "text"
    facet_limit: int = 100
    facet_mincount: int = 2


class Display(BaseModel):
    model_config = ConfigDict(extra="forbid")

    per_page: list[int] = [100, 500, 1000]
    title_field: str
    image_field: str | None = None
    image_prefix: str = ""
    layouts: list[str] = []
    # Sort options for the results toolbar. Each entry's ``solr`` is a Solr sort
    # clause (e.g. "gloss_s asc"); ``label`` is what the dropdown shows. Empty =
    # no sort control (results use Solr's default / relevance order).
    sort: list[ViewEntry] = []


class Collection(BaseModel):
    model_config = ConfigDict(extra="forbid")

    site: Site
    solr: Solr
    display: Display
    views: dict[str, list[ViewEntry]]

    @field_validator("views")
    @classmethod
    def _known_view_names(cls, v: dict) -> dict:
        bad = [k for k in v if k not in VIEW_NAMES]
        if bad:
            raise ValueError(
                f"unknown view name(s) {sorted(bad)}; allowed: {list(VIEW_NAMES)}"
            )
        return v

    # --- convenience accessors used by routes/templates ---

    def view(self, name: str) -> list[ViewEntry]:
        return self.views.get(name, [])

    @property
    def facets(self) -> list[ViewEntry]:
        return self.views.get("facets", [])

    @property
    def facet_labels(self) -> dict[str, str]:
        """solr field -> label, for rendering facet headings."""
        return {e.solr: e.label for e in self.views.get("facets", [])}

    @property
    def labels(self) -> dict[str, str]:
        """solr field -> label across all views (facets/search win), for breadcrumbs."""
        out: dict[str, str] = {}
        for name in VIEW_NAMES:
            for entry in self.views.get(name, []):
                out.setdefault(entry.solr, entry.label)
        return out
