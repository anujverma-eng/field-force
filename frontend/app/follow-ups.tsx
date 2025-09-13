import React, { useState, useEffect } from 'react';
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
import axios from 'axios';
import Constants from 'expo-constants';
import { router } from 'expo-router';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface FollowUpVisit {
  id: string;
  shop_name: string;
  owner_name: string;
  owner_contact: string;
  location: {
    latitude: number;
    longitude: number;
    address: string;
  };
  follow_up_date: string;
  follow_up_notes: string;
  created_at: string;
}

export default function FollowUpsScreen() {
  const [followUps, setFollowUps] = useState<FollowUpVisit[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    loadFollowUps();
  }, []);

  const loadFollowUps = async () => {
    try {
      setIsLoading(true);
      const response = await axios.get(`${BACKEND_URL}/api/shop-visits/follow-ups`);
      setFollowUps(response.data);
    } catch (error) {
      console.error('Error loading follow-ups:', error);
      Alert.alert('Error', 'Failed to load follow-ups');
    } finally {
      setIsLoading(false);
    }
  };

  const onRefresh = async () => {
    setIsRefreshing(true);
    await loadFollowUps();
    setIsRefreshing(false);
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);
    
    const isToday = date.toDateString() === today.toDateString();
    const isTomorrow = date.toDateString() === tomorrow.toDateString();
    const isPast = date < today;
    
    if (isToday) return 'Today';
    if (isTomorrow) return 'Tomorrow';
    if (isPast) return `Overdue - ${date.toLocaleDateString('en-IN')}`;
    
    return date.toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getPriorityColor = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const isPast = date < today;
    const isToday = date.toDateString() === today.toDateString();
    
    if (isPast) return '#FF3B30'; // Red for overdue
    if (isToday) return '#FF9500'; // Orange for today
    return '#34C759'; // Green for future
  };

  const handleCallShop = (contact: string, shopName: string) => {
    Alert.alert(
      'Call Shop',
      `Call ${shopName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Call', 
          onPress: () => {
            // In a real app, this would open the phone dialer
            Alert.alert('Call Feature', `Would dial: ${contact}`);
          }
        },
      ]
    );
  };

  const handleGetDirections = (location: any, shopName: string) => {
    Alert.alert(
      'Get Directions',
      `Navigate to ${shopName}?`,
      [
        { text: 'Cancel', style: 'cancel' },
        { 
          text: 'Navigate', 
          onPress: () => {
            // In a real app, this would open maps with directions
            Alert.alert('Navigation', `Would navigate to: ${location.address}`);
          }
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#007AFF" />
        </TouchableOpacity>
        <Text style={styles.title}>Follow-ups</Text>
        <TouchableOpacity onPress={() => router.push('/shop-visit')} style={styles.addButton}>
          <Ionicons name="add" size={24} color="#007AFF" />
        </TouchableOpacity>
      </View>

      <ScrollView
        style={styles.scrollView}
        refreshControl={
          <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} />
        }
      >
        {followUps.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="calendar-outline" size={64} color="#ccc" />
            <Text style={styles.emptyTitle}>No Follow-ups Scheduled</Text>
            <Text style={styles.emptySubtitle}>
              Visit closed shops to schedule follow-ups
            </Text>
            <TouchableOpacity 
              style={styles.emptyButton}
              onPress={() => router.push('/shop-visit')}
            >
              <Text style={styles.emptyButtonText}>Log New Visit</Text>
            </TouchableOpacity>
          </View>
        ) : (
          followUps.map((followUp) => (
            <View key={followUp.id} style={styles.followUpCard}>
              <View style={styles.cardHeader}>
                <View style={styles.shopInfo}>
                  <Text style={styles.shopName}>{followUp.shop_name}</Text>
                  <Text style={styles.ownerName}>{followUp.owner_name}</Text>
                </View>
                <View 
                  style={[
                    styles.priorityBadge,
                    { backgroundColor: `${getPriorityColor(followUp.follow_up_date)}20` }
                  ]}
                >
                  <Text 
                    style={[
                      styles.priorityText,
                      { color: getPriorityColor(followUp.follow_up_date) }
                    ]}
                  >
                    {formatDate(followUp.follow_up_date)}
                  </Text>
                </View>
              </View>

              <Text style={styles.address}>📍 {followUp.location.address}</Text>
              
              {followUp.follow_up_notes && (
                <View style={styles.notesContainer}>
                  <Text style={styles.notesLabel}>Notes:</Text>
                  <Text style={styles.notesText}>{followUp.follow_up_notes}</Text>
                </View>
              )}

              <View style={styles.actionButtons}>
                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={() => handleCallShop(followUp.owner_contact, followUp.shop_name)}
                >
                  <Ionicons name="call" size={20} color="#007AFF" />
                  <Text style={styles.actionButtonText}>Call</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={styles.actionButton}
                  onPress={() => handleGetDirections(followUp.location, followUp.shop_name)}
                >
                  <Ionicons name="navigate" size={20} color="#007AFF" />
                  <Text style={styles.actionButtonText}>Directions</Text>
                </TouchableOpacity>
                
                <TouchableOpacity 
                  style={[styles.actionButton, styles.visitButton]}
                  onPress={() => router.push('/shop-visit')}
                >
                  <Ionicons name="storefront" size={20} color="#ffffff" />
                  <Text style={[styles.actionButtonText, styles.visitButtonText]}>Visit</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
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
  addButton: {
    padding: 8,
  },
  scrollView: {
    flex: 1,
  },
  emptyState: {
    alignItems: 'center',
    padding: 48,
    marginTop: 64,
  },
  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginTop: 16,
    marginBottom: 8,
  },
  emptySubtitle: {
    fontSize: 16,
    color: '#666',
    textAlign: 'center',
    marginBottom: 24,
  },
  emptyButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  emptyButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  followUpCard: {
    backgroundColor: '#ffffff',
    margin: 16,
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#007AFF10',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  shopInfo: {
    flex: 1,
  },
  shopName: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1a1a1a',
    marginBottom: 4,
  },
  ownerName: {
    fontSize: 14,
    color: '#666',
  },
  priorityBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  priorityText: {
    fontSize: 12,
    fontWeight: '600',
  },
  address: {
    fontSize: 14,
    color: '#666',
    marginBottom: 12,
  },
  notesContainer: {
    backgroundColor: '#f8f9fa',
    padding: 12,
    borderRadius: 8,
    marginBottom: 16,
  },
  notesLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 4,
  },
  notesText: {
    fontSize: 14,
    color: '#1a1a1a',
    lineHeight: 20,
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e1e5e9',
    backgroundColor: '#ffffff',
  },
  visitButton: {
    backgroundColor: '#007AFF',
    borderColor: '#007AFF',
  },
  actionButtonText: {
    fontSize: 14,
    color: '#007AFF',
    marginLeft: 6,
    fontWeight: '600',
  },
  visitButtonText: {
    color: '#ffffff',
  },
});