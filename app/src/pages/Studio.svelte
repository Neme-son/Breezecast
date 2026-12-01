<script lang="ts">
  import StudioHeader from '../components/studio/StudioHeader.svelte';
  import MonitorRow from '../components/studio/MonitorRow.svelte';
  import ServiceCard from '../components/studio/ServiceCard.svelte';
  import SlidesCard from '../components/studio/SlidesCard.svelte';
  import ScenesCard from '../components/studio/ScenesCard.svelte';
  import SourcesCard from '../components/studio/SourcesCard.svelte';
  import AudioCard from '../components/studio/AudioCard.svelte';
  import StatusBar from '../components/studio/StatusBar.svelte';
</script>

<div class="studio">
  <StudioHeader />
  <MonitorRow />
  <div class="docks">
    <ServiceCard />
    <SlidesCard />
    <div class="col"><ScenesCard /><SourcesCard /></div>
    <div class="audio"><AudioCard /></div>
  </div>
  <StatusBar />
</div>

<style>
  /* Scrolls instead of crushing the docks when the window is short (small laptops, display scaling). */
  .studio { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 10px; padding: 10px 14px 0; overflow-y: auto; }
  .docks { flex: 1; min-height: 360px; display: grid; grid-template-columns: minmax(230px, 280px) minmax(0, 1fr) minmax(220px, 260px) minmax(260px, 310px); gap: 10px; }
  .col { display: grid; grid-template-rows: auto minmax(0, 1fr); gap: 10px; min-height: 0; }
  .audio { display: flex; min-height: 0; }
  .audio > :global(.card) { flex: 1; }
  @media (max-width: 1400px) {
    .docks { min-height: 510px; grid-template-columns: minmax(200px, 250px) minmax(0, 1fr) minmax(210px, 250px); grid-template-rows: minmax(310px, 1fr) auto; }
    .audio { grid-column: 1 / -1; height: 190px; }
  }
</style>
