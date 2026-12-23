"""Autosuggest blueprint.

    GET /suggest?q=<typed>&field=<solr_field>[&limit=N][&mincount=N]
        -> JSON [{"value", "count"}, ...]

Prefix term-completion for the search box, backed by Solr ``facet.prefix``
(see ``SolrRepository.suggest``). ``field`` is the Solr field to complete
against — normally whatever is chosen in the search dropdown, or ``text``
(Solr's catch-all) when "all fields" is selected. ``q`` and ``field`` are the
usual pair; ``limit`` and ``mincount`` are optional.
"""
from __future__ import annotations

from flask import Blueprint, g, jsonify, request

bp = Blueprint("suggest", __name__)


def _int_arg(name: str, default: int, *, lo: int, hi: int) -> int:
    try:
        return max(lo, min(hi, int(request.args.get(name, default))))
    except (TypeError, ValueError):
        return default


@bp.route("/suggest")
def suggest():
    repo = g.get("repository")
    q = (request.args.get("q") or "").strip()
    if repo is None or not q:
        return jsonify([])
    field = request.args.get("field") or g.collection.solr.default_field
    limit = _int_arg("limit", 10, lo=1, hi=50)
    mincount = _int_arg("mincount", 1, lo=1, hi=1_000_000)
    return jsonify(repo.suggest(field, q, limit=limit, mincount=mincount))
