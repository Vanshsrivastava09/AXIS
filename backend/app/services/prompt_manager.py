from jinja2 import Template
from typing import Dict, Any


class PromptManager:
    """Manage prompt templates and rendering for AI calls.

    Templates are Jinja2 templates. This manager keeps a small registry
    of templates identified by keys.
    """

    def __init__(self):
        self._templates: Dict[str, str] = {}

    def register(self, name: str, template: str) -> None:
        self._templates[name] = template

    def render(self, name: str, context: Dict[str, Any]) -> str:
        if name not in self._templates:
            raise KeyError(f"Unknown prompt template: {name}")
        tpl = Template(self._templates[name])
        return tpl.render(**context)

    def list_templates(self):
        return list(self._templates.keys())
