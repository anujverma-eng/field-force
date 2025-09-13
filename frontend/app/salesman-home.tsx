import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';
import Constants from 'expo-constants';
import { router } from 'expo-router';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface User {
  id: string;
  username: string;
  role: string;
  full_name: string;
  is_active: boolean;
  created_at: string;
}

interface ShopVisit {
  id: string;
  shop_name: string;
  owner_name: string;
  order_received: boolean;
  order_amount?: number;
  created_at: string;
  is_closed: boolean;
}

export default function SalesmanHomeScreen() {
  const [user, setUser] = useState<User | null>(null);
  const [visits, setVisits] = useState<ShopVisit[]>([]);
  const [stats, setStats] = useState({
    todayVisits: 0,
    todayOrders: 0,
    todayAmount: 0,
    followUps: 0,
  });
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    loadUserData();
    loadData();
  }, []);

  const loadUserData = async () => {
    try {
      const storedUser = await AsyncStorage.getItem('@fieldforce_user');
      if (storedUser) {
        setUser(JSON.parse(storedUser));
      }
    } catch (error) {
      console.error('Error loading user data:', error);
    }
  };

  const loadData = async () => {
    try {
      const response = await axios.get(`${BACKEND_URL}/api/shop-visits`);
      const visitsData = response.data;
      setVisits(visitsData.slice(0, 5)); // Show latest 5 visits

      // Calculate today's stats
      const today = new Date().toDateString();
      const todayVisits = visitsData.filter((v: ShopVisit) => 
        new Date(v.created_at).toDateString() === today
      );
      
      const todayVisitsCount = todayVisits.length;
      const todayOrdersCount = todayVisits.filter((v: ShopVisit) => v.order_received).length;
      const todayAmount = todayVisits
        .filter((v: ShopVisit) => v.order_received && v.order_amount)
        .reduce((sum: number, v: ShopVisit) => sum + (v.order_amount || 0), 0);
      const followUps = visitsData.filter((v: ShopVisit) => v.is_closed).length;

      setStats({
        todayVisits: todayVisitsCount,
        todayOrders: todayOrdersCount,
        todayAmount,
        followUps,
      });
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadData();
    setIsRefreshing(false);
  };

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Logout', 
          style: 'destructive', 
          onPress: async () => {
            try {
              await AsyncStorage.removeItem('@fieldforce_token');
              await AsyncStorage.removeItem('@fieldforce_user');
              delete axios.defaults.headers.common['Authorization'];
              router.replace('/');
            } catch (error) {
              console.error('Logout error:', error);
            }
          }
        },
      ]
    );
  };

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      time: 'numeric',
    });
  };

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
        }
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>Welcome back,</Text>
            <Text style={styles.userName}>{user?.full_name}</Text>
          </View>
          <TouchableOpacity onPress={handleLogout} style={styles.logoutButton}>
            <Ionicons name="log-out-outline" size={24} color="#FF3B30" />
          </TouchableOpacity>
        </View>

        {/* Quick Actions */}
        <View style={styles.actionsContainer}>
          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => router.push('/shop-visit')}
          >
            <Ionicons name="add-circle" size={32} color="#007AFF" />
            <Text style={styles.actionTitle}>New Visit</Text>
            <Text style={styles.actionSubtitle}>Log a shop visit</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.actionCard}
            onPress={() => router.push('/follow-ups')}
          >
            <Ionicons name="calendar" size={32} color="#FF9500" />
            <Text style={styles.actionTitle}>Follow-ups</Text>
            <Text style={styles.actionSubtitle}>View pending</Text>
          </TouchableOpacity>
        </View>

        {/* Today's Stats */}
        <View style={styles.statsContainer}>
          <Text style={styles.statsTitle}>Today's Performance</Text>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, styles.primaryCard]}>
              <Ionicons name="storefront" size={24} color="#007AFF" />
              <Text style={styles.statNumber}>{stats.todayVisits}</Text>
              <Text style={styles.statLabel}>Visits</Text>
            </View>
            <View style={[styles.statCard, styles.successCard]}>
              <Ionicons name="checkmark-circle" size={24} color="#34C759" />
              <Text style={styles.statNumber}>{stats.todayOrders}</Text>
              <Text style={styles.statLabel}>Orders</Text>
            </View>
          </View>
          <View style={styles.statsRow}>
            <View style={[styles.statCard, styles.warningCard]}>
              <Ionicons name="cash" size={24} color="#FF9500" />
              <Text style={styles.statNumber}>{formatCurrency(stats.todayAmount)}</Text>
              <Text style={styles.statLabel}>Revenue</Text>
            </View>
            <View style={[styles.statCard, styles.infoCard]}>
              <Ionicons name="calendar" size={24} color="#5856D6" />
              <Text style={styles.statNumber}>{stats.followUps}</Text>
              <Text style={styles.statLabel}>Follow-ups</Text>
            </View>
          </View>
        </View>

        {/* Recent Visits */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Recent Visits</Text>
          {visits.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="clipboard-outline" size={48} color="#ccc" />
              <Text style={styles.emptyText}>No visits recorded yet</Text>
              <TouchableOpacity 
                style={styles.startButton}
                onPress={() => router.push('/shop-visit')}
              >
                <Text style={styles.startButtonText}>Start Your First Visit</Text>
              </TouchableOpacity>
            </View>
          ) : (
            visits.map((visit) => (
              <View key={visit.id} style={styles.visitCard}>
                <View style={styles.visitHeader}>
                  <Text style={styles.shopName}>{visit.shop_name}</Text>
                  <View
                    style={[
                      styles.statusBadge,
                      visit.order_received ? styles.successBadge : styles.neutralBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.statusText,
                        visit.order_received ? styles.successText : styles.neutralText,
                      ]}
                    >
                      {visit.order_received ? 'Order' : 'No Order'}
                    </Text>
                  </View>
                </View>
                <Text style={styles.ownerName}>Contact: {visit.owner_name}</Text>
                {visit.order_received && visit.order_amount && (
                  <Text style={styles.orderAmount}>
                    Amount: {formatCurrency(visit.order_amount)}
                  </Text>
                )}
                <Text style={styles.visitDate}>{formatDate(visit.created_at)}</Text>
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
  scrollView: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e1e5e9',
  },
  greeting: {
    fontSize: 16,
    color: '#666',
  },
  userName: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1a1a1a',
  },
  logoutButton: {
    padding: 8,
  },
  actionsContainer: {
    flexDirection: 'row',
    padding: 20,
    gap: 16,
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#e1e5e9',
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginTop: 8,
  },
  actionSubtitle: {
    fontSize: 12,
    color: '#666',
    marginTop: 4,
  },
  statsContainer: {
    paddingHorizontal: 20,
  },
  statsTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#ffffff',
    padding: 16,
    borderRadius: 12,
    marginHorizontal: 4,
    alignItems: 'center',
    borderWidth: 1,
  },
  primaryCard: {
    borderColor: '#007AFF20',
  },
  successCard: {
    borderColor: '#34C75920',
  },
  warningCard: {
    borderColor: '#FF950020',
  },
  infoCard: {
    borderColor: '#5856D620',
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
  section: {
    backgroundColor: '#ffffff',
    margin: 20,
    borderRadius: 12,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 16,
  },
  emptyState: {
    alignItems: 'center',
    padding: 32,
  },
  emptyText: {
    fontSize: 16,
    color: '#666',
    marginTop: 8,
    marginBottom: 16,
  },
  startButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  startButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  visitCard: {
    backgroundColor: '#f8f9fa',
    padding: 16,
    borderRadius: 8,
    marginBottom: 12,
  },
  visitHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  shopName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1a1a1a',
    flex: 1,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  successBadge: {
    backgroundColor: '#34C75920',
  },
  neutralBadge: {
    backgroundColor: '#66666620',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  successText: {
    color: '#34C759',
  },
  neutralText: {
    color: '#666',
  },
  ownerName: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  orderAmount: {
    fontSize: 14,
    color: '#34C759',
    fontWeight: '600',
    marginBottom: 4,
  },
  visitDate: {
    fontSize: 12,
    color: '#999',
  },
});