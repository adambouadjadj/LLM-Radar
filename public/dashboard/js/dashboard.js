/**
 * Dashboard principal pour PromptWatch FR
 * Utilise les composants shadcn/ui et Chart.js
 */
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../../../src/dashboard/components/ui/card.js';
import { Button } from '../../../src/dashboard/components/ui/button.js';

// Module principal du dashboard
const Dashboard = {
  // Stockage des instances de graphiques
  charts: {},

  /**
   * Initialisation du dashboard
   */
  init() {
    console.log('Initialisation du dashboard avec shadcn/ui et Chart.js');
    this.setupEventListeners();
    this.loadInitialData();
  },

  /**
   * Configuration des écouteurs d'événements
   */
  setupEventListeners() {
    // À implémenter selon les besoins spécifiques
    document.addEventListener('DOMContentLoaded', () => {
      console.log('Dashboard DOM chargé');
    });

    // Ajouter des écouteurs pour les filtres ou les boutons de navigation si nécessaire
    window.addEventListener('resize', () => {
      // Redimensionner les graphiques si nécessaire
      if (this.charts.modelUsage) this.charts.modelUsage.resize();
      if (this.charts.responseCount) this.charts.responseCount.resize();
    });
  },

  /**
   * Chargement des données initiales
   */
  async loadInitialData() {
    try {
      // Exemple de chargement de données depuis l'API
      // const response = await fetch('/api/dashboard/summary');
      // const data = await response.json();
      // this.renderDashboard(data);
      
      // Données factices plus détaillées pour le dashboard
      const mockData = {
        // KPIs
        activeAnalyses: 1,
        activePrompts: 5,
        totalResponses: 8,
        organicBrandMentionsCount: 0,
        
        // Utilisation du modèle
        modelUsageData: {
          modelUsageValue: 8,
          modelDistribution: [
            { model: 'GPT-4', count: 5, color: '#3B82F6' },
            { model: 'Claude 3', count: 2, color: '#8B5CF6' },
            { model: 'Gemini', count: 1, color: '#10B981' }
          ]
        },
        
        // Top domaines cités
        topCitedDomainsData: {
          topCitedDomains: [
            { name: 'reebok.com', count: 77, status: 'neutral' },
            { name: 'puma.com', count: 75, status: 'neutral' },
            { name: 'converse.com', count: 73, status: 'neutral' },
            { name: 'nike.com', count: 18, status: 'down' },
            { name: 'adidas.com', count: 10, status: 'up' },
            { name: 'newbalance.com', count: 8, status: 'neutral' },
            { name: 'underarmour.com', count: 5, status: 'down' }
          ]
        },
        
        // Mentions de marque organiques
        organicBrandMentionsDetailedData: {
          organicBrandMentions: [
            { name: 'Norwegian Cruise Line', change: '- 0%', count: 4, unit: 'Ment.' },
            { name: 'Carnival Cruise Line', change: '- 0%', count: 2, unit: 'Ment.' },
            { name: 'MSC Cruises', change: '- 0%', count: 2, unit: 'Ment.' },
            { name: 'Holland America Line', change: '- 0%', count: 2, unit: 'Ment.' },
            { name: 'Cruise Critic', change: '- 0%', count: 2, unit: 'Ment.' },
            { name: 'Costa Croisières', change: '- 0%', count: 2, unit: 'Ment.' },
            { name: 'MSC Croisières', change: '- 0%', count: 2, unit: 'Ment.' }
          ]
        },
        
        // Compteur de réponses par modèle
        responseCountByModelData: {
          labels: ['10 Mai', '11 Mai', '12 Mai', '13 Mai', '14 Mai', '15 Mai', '16 Mai', '17 Mai', '18 Mai', '19 Mai', '20 Mai'],
          datasets: [
            {
              label: 'GPT-4',
              data: [0, 0, 0, 1, 2, 0, 0, 3, 2, 0, 0],
              backgroundColor: '#3B82F6'
            },
            {
              label: 'Claude 3',
              data: [0, 0, 0, 0, 1, 1, 0, 0, 1, 0, 0],
              backgroundColor: '#8B5CF6'
            },
            {
              label: 'Gemini',
              data: [0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0],
              backgroundColor: '#10B981'
            }
          ]
        }
      };
      
      this.renderDashboard(mockData);
    } catch (error) {
      console.error('Erreur lors du chargement des données:', error);
    }
  },

  /**
   * Rendu du dashboard avec les données
   */
  renderKPIs(kpis) {
    const kpiSection = document.getElementById('kpi-section');
    if (!kpiSection) return;

    kpiSection.innerHTML = ''; // Clear previous KPIs

    // Couleurs pour les différents KPIs
    const kpiColors = [
      'bg-blue-50 border-blue-200 text-blue-700',  // Analyse en cours
      'bg-green-50 border-green-200 text-green-700', // Prompt en cours
      'bg-purple-50 border-purple-200 text-purple-700', // Réponses totales
      'bg-amber-50 border-amber-200 text-amber-700'  // Mention de marque
    ];

    kpis.forEach((kpi, index) => {
      const colorClass = kpiColors[index % kpiColors.length];
      
      const kpiElement = document.createElement('div');
      kpiElement.className = `p-6 rounded-lg shadow border ${colorClass.split(' ')[0]} border-${colorClass.split(' ')[1]}`;
      kpiElement.innerHTML = `
        <div class="flex flex-col">
          <h3 class="text-lg font-semibold ${colorClass.split(' ')[2]}">${kpi.title}</h3>
          <p class="text-sm text-gray-500 mb-3">${kpi.description}</p>
          <div class="flex items-end justify-between">
            <span class="text-4xl font-bold ${colorClass.split(' ')[2]}">${kpi.value}</span>
            ${kpi.subtext ? `<span class="text-xs text-gray-500">${kpi.subtext}</span>` : ''}
          </div>
        </div>
      `;
      kpiSection.appendChild(kpiElement);
    });
  },

  renderModelUsageDonut(data) {
    const valueElement = document.getElementById('model-usage-value');
    if (valueElement) {
      valueElement.textContent = data.modelUsageValue || 8;
    }
    
    // Créer le graphique donut avec Chart.js
    const chartCanvas = document.getElementById('model-usage-chart');
    if (!chartCanvas) return;
    
    // Détruire le graphique existant s'il y en a un
    if (this.charts.modelUsage) {
      this.charts.modelUsage.destroy();
    }
    
    const modelData = data.modelDistribution || [
      { model: 'GPT-4', count: 5, color: '#3B82F6' },
      { model: 'Claude 3', count: 2, color: '#8B5CF6' },
      { model: 'Gemini', count: 1, color: '#10B981' }
    ];
    
    this.charts.modelUsage = new Chart(chartCanvas, {
      type: 'doughnut',
      data: {
        labels: modelData.map(item => item.model),
        datasets: [{
          data: modelData.map(item => item.count),
          backgroundColor: modelData.map(item => item.color),
          borderWidth: 0,
          hoverOffset: 4
        }]
      },
      options: {
        cutout: '75%',
        responsive: true,
        maintainAspectRatio: true,
        plugins: {
          legend: {
            display: false
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                const label = context.label || '';
                const value = context.raw || 0;
                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                const percentage = Math.round((value / total) * 100);
                return `${label}: ${value} (${percentage}%)`;
              }
            }
          }
        }
      }
    });
  },

  renderTopCitedDomainsList(data) {
    const listElement = document.getElementById('top-cited-domains-list');
    if (!listElement) return;
    listElement.innerHTML = ''; // Clear list
    
    const domains = data.topCitedDomains || [];
    
    if (domains.length === 0) {
      const emptyMessage = document.createElement('li');
      emptyMessage.className = 'text-gray-400 text-center py-4';
      emptyMessage.textContent = 'Aucun domaine cité pour le moment';
      listElement.appendChild(emptyMessage);
      return;
    }
    
    domains.forEach(domain => {
      const li = document.createElement('li');
      li.className = 'flex justify-between items-center py-2 px-3 bg-gray-50 rounded hover:bg-gray-100 transition-colors mb-2';
      
      // Icône de statut (up/down/neutral)
      let statusIcon = '';
      if (domain.status === 'up') {
        statusIcon = '<span class="text-green-500 ml-2">↑</span>';
      } else if (domain.status === 'down') {
        statusIcon = '<span class="text-red-500 ml-2">↓</span>';
      }
      
      li.innerHTML = `
        <span class="flex items-center">
          <img src="https://www.google.com/s2/favicons?domain=${domain.name}&sz=16" alt="" class="w-4 h-4 mr-2">
          ${domain.name}
          ${statusIcon}
        </span>
        <span class="text-gray-700 font-medium bg-gray-200 px-2 py-0.5 rounded-full text-xs">${domain.count}</span>
      `;
      listElement.appendChild(li);
    });
  },

  renderOrganicBrandMentionsList(data) {
    const listElement = document.getElementById('organic-brand-mentions-detailed-list');
    if (!listElement) return;
    listElement.innerHTML = ''; // Clear list
    
    const mentions = data.organicBrandMentions || [];
    
    if (mentions.length === 0) {
      const emptyMessage = document.createElement('li');
      emptyMessage.className = 'text-gray-400 text-center py-4';
      emptyMessage.textContent = 'Aucune mention de marque pour le moment';
      listElement.appendChild(emptyMessage);
      return;
    }
    
    mentions.forEach((mention, index) => {
      const li = document.createElement('li');
      li.className = 'flex justify-between items-center py-2 border-b border-gray-100 last:border-b-0 hover:bg-gray-50 px-2 rounded transition-colors';
      
      // Déterminer la couleur du changement
      let changeClass = 'text-gray-400';
      if (mention.change.includes('+')) {
        changeClass = 'text-green-500';
      } else if (mention.change.includes('-') && mention.change !== '- 0%') {
        changeClass = 'text-red-500';
      }
      
      li.innerHTML = `
        <div class="flex items-center">
          <span class="text-gray-500 w-6 text-right mr-2">${index + 1}.</span>
          <span class="font-medium">${mention.name}</span>
        </div>
        <div class="flex items-center">
          <span class="text-xs ${changeClass} mr-3">${mention.change}</span>
          <span class="text-gray-700 font-medium bg-gray-100 px-2 py-0.5 rounded-full text-xs">${mention.count} ${mention.unit}</span>
        </div>
      `;
      listElement.appendChild(li);
    });
  },

  renderResponseCountByModelChart(data) {
    const chartCanvas = document.getElementById('response-count-chart');
    if (!chartCanvas) return;
    
    // Détruire le graphique existant s'il y en a un
    if (this.charts.responseCount) {
      this.charts.responseCount.destroy();
    }
    
    // Créer le graphique en barres avec Chart.js
    this.charts.responseCount = new Chart(chartCanvas, {
      type: 'bar',
      data: {
        labels: data.labels || [],
        datasets: data.datasets || []
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            stacked: true,
            grid: {
              display: false
            }
          },
          y: {
            stacked: true,
            beginAtZero: true,
            ticks: {
              precision: 0
            }
          }
        },
        plugins: {
          legend: {
            position: 'top',
            align: 'end'
          },
          tooltip: {
            mode: 'index',
            intersect: false
          }
        }
      }
    });
  },

  renderDashboard(data) {
    // Ligne 1: KPIs
    const kpis = [
      { title: 'Analyse en cours', description: 'Monitors actifs', value: data.activeMonitors || 1 },
      { title: 'Prompt en cours', description: 'Prompts actifs', value: data.activePrompts || 5 },
      { title: 'Réponses totales', description: 'Total des réponses', value: data.totalResponses || 8 },
      { title: 'Mention de marque organique', description: 'Total des mentions', value: data.organicBrandMentionsCount || 0 }
    ];
    this.renderKPIs(kpis);

    // Ligne 2: Utilisation Modèle, Top Domaines, Mentions Marques (liste)
    this.renderModelUsageDonut(data.modelUsageData || { modelUsageValue: 8 }); 
    this.renderTopCitedDomainsList(data.topCitedDomainsData || {});
    this.renderOrganicBrandMentionsList(data.organicBrandMentionsDetailedData || {});
    
    // Ligne 3: Compteur de réponses/modèles
    this.renderResponseCountByModelChart(data.responseCountByModelData || {});

    console.log('Dashboard rendu avec la nouvelle structure et données factices:', data);
  }
};

// Initialisation au chargement de la page
document.addEventListener('DOMContentLoaded', () => {
  Dashboard.init();
});

// Export pour utilisation dans d'autres modules
window.Dashboard = Dashboard;
