from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any, AsyncIterator, Optional


@dataclass
class ProviderResult:
    text: str = ""
    provider: str = ""
    model: str = ""
    error: Optional[str] = None
    meta: dict[str, Any] = field(default_factory=dict)


class LlmProvider(ABC):
    name: str = "base"

    @abstractmethod
    async def health(self) -> dict[str, Any]:
        ...

    @abstractmethod
    async def complete(
        self,
        messages: list[dict[str, str]],
        *,
        model: Optional[str] = None,
        max_tokens: int = 250,
        temperature: float = 0.2,
    ) -> ProviderResult:
        ...

    @abstractmethod
    def stream(
        self,
        messages: list[dict[str, str]],
        *,
        model: Optional[str] = None,
        max_tokens: int = 250,
        temperature: float = 0.2,
    ) -> AsyncIterator[str]:
        ...
