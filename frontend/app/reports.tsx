import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import axios from 'axios';
import Constants from 'expo-constants';
import { router } from 'expo-router';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;
const { width } = Dimensions.get('window');

interface User {
  id: string;
  username: string;
  full_name: string;
  role: string;
}

interface ShopVisit {
  id: string;
  salesman_id: string;
  shop_name: string;
  owner_name: string;
  order_received: boolean;
  order_amount?: number;
  discount_given?: number;
  created_at: string;
  is_closed: boolean;
}

interface SalesmanReport {
  salesman: User;
  totalVisits: number;
  ordersReceived: number;
  totalRevenue: number;
  avgOrderValue: number;
  conversionRate: number;
  followUps: number;
}

export default function ReportsScreen() {
  const [visits, setVisits] = useState<ShopVisit[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [salesmanReports, setSalesmanReports] = useState<SalesmanReport[]>([]);
  const [overallStats, setOverallStats] = useState({
    totalVisits: 0,
    totalOrders: 0,
    totalRevenue: 0,
    avgOrderValue: 0,
    conversionRate: 0,
    totalFollowUps: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState('all'); // all, today, week, month

  useEffect(() => {
    loadReportData();
  }, []);

  const loadReportData = async () => {
    try {
      setIsLoading(true);
      
      // Load visits and users in parallel
      const [visitsResponse, usersResponse] = await Promise.all([
        axios.get(`${BACKEND_URL}/api/shop-visits`),
        axios.get(`${BACKEND_URL}/api/users`),
      ]);

      const visitsData = visitsResponse.data;
      const usersData = usersResponse.data;
      
      setVisits(visitsData);
      setUsers(usersData);
      
      // Calculate reports
      calculateReports(visitsData, usersData);
    } catch (error) {
      console.error('Error loading report data:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadReportData();
    setIsRefreshing(false);
  };

  const filterVisitsByPeriod = (visits: ShopVisit[]) => {
    const now = new Date();
    
    switch (selectedPeriod) {
      case 'today':
        return visits.filter(visit => 
          new Date(visit.created_at).toDateString() === now.toDateString()
        );
      case 'week': {
        const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        return visits.filter(visit => 
          new Date(visit.created_at) >= weekAgo
        );
      }
      case 'month': {
        const monthAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        return visits.filter(visit => 
          new Date(visit.created_at) >= monthAgo
        );
      }
      default:
        return visits;
    }
  };

  const calculateReports = (allVisits: ShopVisit[], allUsers: User[]) => {
    const filteredVisits = filterVisitsByPeriod(allVisits);
    const salesmen = allUsers.filter(user => user.role === 'salesman');
    
    // Calculate overall stats
    const totalVisits = filteredVisits.length;
    const totalOrders = filteredVisits.filter(v => v.order_received).length;
    const totalRevenue = filteredVisits
      .filter(v => v.order_received && v.order_amount)
      .reduce((sum, v) => sum + (v.order_amount || 0), 0);
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;
    const conversionRate = totalVisits > 0 ? (totalOrders / totalVisits) * 100 : 0;
    const totalFollowUps = filteredVisits.filter(v => v.is_closed).length;

    setOverallStats({
      totalVisits,
      totalOrders,
      totalRevenue,
      avgOrderValue,
      conversionRate,
      totalFollowUps,
    });

    // Calculate individual salesman reports
    const reports: SalesmanReport[] = salesmen.map(salesman => {
      const salesmanVisits = filteredVisits.filter(v => v.salesman_id === salesman.id);
      const salesmanOrders = salesmanVisits.filter(v => v.order_received);
      const salesmanRevenue = salesmanOrders
        .filter(v => v.order_amount)
        .reduce((sum, v) => sum + (v.order_amount || 0), 0);
      const salesmanFollowUps = salesmanVisits.filter(v => v.is_closed).length;

      return {
        salesman,
        totalVisits: salesmanVisits.length,
        ordersReceived: salesmanOrders.length,
        totalRevenue: salesmanRevenue,
        avgOrderValue: salesmanOrders.length > 0 ? salesmanRevenue / salesmanOrders.length : 0,
        conversionRate: salesmanVisits.length > 0 ? (salesmanOrders.length / salesmanVisits.length) * 100 : 0,
        followUps: salesmanFollowUps,
      };
    });

    // Sort by total revenue descending
    reports.sort((a, b) => b.totalRevenue - a.totalRevenue);
    setSalesmanReports(reports);
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const formatPercentage = (value: number) => {
    return `${value.toFixed(1)}%`;
  };

  const getPeriodLabel = () => {
    switch (selectedPeriod) {
      case 'today': return 'Today';
      case 'week': return 'Last 7 Days';
      case 'month': return 'Last 30 Days';
      default: return 'All Time';
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#007AFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Sales Reports</Text>
        <View style={styles.placeholder} />
      </View>

      {/* Period Filter */}
      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {[
            { key: 'all', label: 'All Time' },
            { key: 'today', label: 'Today' },
            { key: 'week', label: '7 Days' },
            { key: 'month', label: '30 Days' },
          ].map((period) => (
            <TouchableOpacity
              key={period.key}
              style={[
                styles.filterButton,
                selectedPeriod === period.key && styles.filterButtonActive,
              ]}
              onPress={() => {
                setSelectedPeriod(period.key);
                calculateReports(visits, users);
              }}
            >
              <Text
                style={[
                  styles.filterButtonText,
                  selectedPeriod === period.key && styles.filterButtonTextActive,
                ]}
              >
                {period.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
        }
      >
        {/* Overall Performance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Overall Performance - {getPeriodLabel()}</Text>
          
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Ionicons name="storefront" size={24} color="#007AFF" />
              <Text style={styles.statNumber}>{overallStats.totalVisits}</Text>
              <Text style={styles.statLabel}>Total Visits</Text>
            </View>
            
            <View style={styles.statCard}>
              <Ionicons name="checkmark-circle" size={24} color="#34C759" />
              <Text style={styles.statNumber}>{overallStats.totalOrders}</Text>
              <Text style={styles.statLabel}>Orders</Text>
            </View>
            
            <View style={styles.statCard}>
              <Ionicons name="cash" size={24} color="#FF9500" />
              <Text style={styles.statNumber}>{formatCurrency(overallStats.totalRevenue)}</Text>
              <Text style={styles.statLabel}>Revenue</Text>
            </View>
            
            <View style={styles.statCard}>
              <Ionicons name="trending-up" size={24} color="#5856D6" />
              <Text style={styles.statNumber}>{formatPercentage(overallStats.conversionRate)}</Text>
              <Text style={styles.statLabel}>Conversion</Text>
            </View>
          </View>

          <View style={styles.additionalStats}>
            <View style={styles.additionalStatItem}>
              <Text style={styles.additionalStatLabel}>Avg Order Value</Text>
              <Text style={styles.additionalStatValue}>{formatCurrency(overallStats.avgOrderValue)}</Text>
            </View>
            <View style={styles.additionalStatItem}>
              <Text style={styles.additionalStatLabel}>Follow-ups</Text>
              <Text style={styles.additionalStatValue}>{overallStats.totalFollowUps}</Text>
            </View>
          </View>
        </View>

        {/* Salesman Performance */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Salesman Performance</Text>
          
          {salesmanReports.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="people-outline" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No salesman data available</Text>
            </View>
          ) : (
            salesmanReports.map((report, index) => (
              <View key={report.salesman.id} style={styles.salesmanCard}>
                <View style={styles.salesmanHeader}>
                  <View style={styles.salesmanInfo}>
                    <View style={styles.salesmanRank}>
                      <Text style={styles.rankNumber}>#{index + 1}</Text>
                    </View>
                    <View style={styles.salesmanDetails}>
                      <Text style={styles.salesmanName}>{report.salesman.full_name}</Text>
                      <Text style={styles.salesmanUsername}>@{report.salesman.username}</Text>
                    </View>
                  </View>
                </View>

                <View style={styles.salesmanStats}>
                  <View style={styles.salesmanStatItem}>
                    <Text style={styles.salesmanStatNumber}>{report.totalVisits}</Text>
                    <Text style={styles.salesmanStatLabel}>Visits</Text>
                  </View>
                  <View style={styles.salesmanStatItem}>
                    <Text style={styles.salesmanStatNumber}>{report.ordersReceived}</Text>
                    <Text style={styles.salesmanStatLabel}>Orders</Text>
                  </View>
                  <View style={styles.salesmanStatItem}>
                    <Text style={styles.salesmanStatNumber}>{formatCurrency(report.totalRevenue)}</Text>
                    <Text style={styles.salesmanStatLabel}>Revenue</Text>
                  </View>
                  <View style={styles.salesmanStatItem}>
                    <Text style={styles.salesmanStatNumber}>{formatPercentage(report.conversionRate)}</Text>
                    <Text style={styles.salesmanStatLabel}>Conversion</Text>
                  </View>
                </View>
              </View>
            ))
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9',
  },
  backButton: {
    padding: 8,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  placeholder: {
    width: 40,
  },
  filterContainer: {
    backgroundColor: '#ffffff',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9',
  },
  filterButton: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    marginRight: 12,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e1e5e9',
    backgroundColor: '#ffffff',
  },
  filterButtonActive: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  filterButtonText: {
    fontSize: 14,
    color: '#666',
    fontWeight: '500',
  },
  filterButtonTextActive: {
    color: '#ffffff',
  },
  scrollView: {
    flex: 1,
  },
  section: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: -6,
  },
  statCard: {
    width: (width - 64) / 2,
    margin: 6,
    padding: 16,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginTop: 8,
  },
  statLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  additionalStats: {
    flexDirection: 'row',
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#e1e5e9',
  },
  additionalStatItem: {
    flex: 1,
    alignItems: 'center',
  },
  additionalStatLabel: {
    fontSize: 12,
    color: '#666',
    marginBottom: 4,
  },
  additionalStatValue: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  emptyState: {
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 16,
  },
  salesmanCard: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  salesmanHeader: {
    marginBottom: 16,
  },
  salesmanInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  salesmanRank: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  rankNumber: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  salesmanDetails: {
    flex: 1,
  },
  salesmanName: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  salesmanUsername: {
    fontSize: 14,
    color: '#666',
  },
  salesmanStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  salesmanStatItem: {
    alignItems: 'center',
  },
  salesmanStatNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  salesmanStatLabel: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
});