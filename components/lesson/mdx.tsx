/** Components available in every lesson MDX file without importing. */
import { Screen } from "./LessonShell";
import { TermLink } from "./TermLink";
import { CommonMistakes, InIndustry, SummaryCard, TryItElsewhere, YouWillNeed } from "./parts";
import { NFLadder } from "./NFLadder";
import { StoreMap } from "./StoreMap";
import { Quiz } from "./Quiz";
import { Callout } from "@/components/ui/Callout";
import { ToneBadge } from "@/components/ui/ToneBadge";
import {
  DatasetTable,
  TableAnatomy,
  OrdersSheet,
  OrdersAnomalies,
  DatasetAnomalies,
  OrdersFinalPreview,
  RelationAnatomy,
  AtomicCheck,
} from "./presets/tables";
import { KeyExplorer, PrimeAttributes, ForeignKeyDemo, DatasetKeyFinder } from "./presets/keys";
import {
  DatasetFDGraph,
  FDClassifierTool,
  DatasetDetective,
  BuildFDsChallenge,
} from "./presets/fds";
import { DatasetClosure, ProofPlayer, ClosureToolkit, MinimalCoverPlayer } from "./presets/closure";
import {
  NFCheck,
  NormalizePlayer,
  OneNFCompare,
  SchemaNF,
  SchemaAnomalies,
  LostRuleDemo,
} from "./presets/normalForms";
import { SplitJoin, SplitChase, BinaryRule, PreservationCompare } from "./presets/decompositions";
import { MVDAddColour, JoinPairs } from "./presets/beyondBCNF";
import {
  WorkloadCompare,
  StoredTotalDemo,
  RatingSummaryTable,
  TriggerSQL,
  StarSchemaSQL,
  CategoryRevenue,
  IndexSQL,
  DesignChecklist,
} from "./presets/industry";
import {
  CapstoneRepetition,
  CapstoneAnomalies,
  CapstoneNormalize,
  CapstoneResult,
  CapstoneSQL,
} from "./presets/capstone";
import { ProgressSummary, Certificate } from "./presets/completion";

export const lessonComponents = {
  Screen,
  TermLink,
  CommonMistakes,
  InIndustry,
  SummaryCard,
  TryItElsewhere,
  YouWillNeed,
  NFLadder,
  StoreMap,
  Quiz,
  Callout,
  ToneBadge,
  DatasetTable,
  TableAnatomy,
  OrdersSheet,
  OrdersAnomalies,
  DatasetAnomalies,
  OrdersFinalPreview,
  RelationAnatomy,
  AtomicCheck,
  KeyExplorer,
  PrimeAttributes,
  ForeignKeyDemo,
  DatasetKeyFinder,
  DatasetFDGraph,
  FDClassifierTool,
  DatasetDetective,
  BuildFDsChallenge,
  DatasetClosure,
  ProofPlayer,
  ClosureToolkit,
  MinimalCoverPlayer,
  NFCheck,
  NormalizePlayer,
  OneNFCompare,
  SchemaNF,
  SchemaAnomalies,
  LostRuleDemo,
  SplitJoin,
  SplitChase,
  BinaryRule,
  PreservationCompare,
  MVDAddColour,
  JoinPairs,
  WorkloadCompare,
  StoredTotalDemo,
  RatingSummaryTable,
  TriggerSQL,
  StarSchemaSQL,
  CategoryRevenue,
  IndexSQL,
  DesignChecklist,
  CapstoneRepetition,
  CapstoneAnomalies,
  CapstoneNormalize,
  CapstoneResult,
  CapstoneSQL,
  ProgressSummary,
  Certificate,
};
