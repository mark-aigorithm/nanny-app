import React, { useEffect, useState } from 'react';
import {
  View,
  ScrollView,
  Pressable,
  Image,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Text, TextInput } from '@mobile/components/ui/text';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { COMMUNITY_TAGS, type CreateCommunityPostRequest } from '@nanny-app/shared';

import { KeyboardAvoidingView } from '@mobile/components/ui';
import { POST_TYPE_ICONS } from '@mobile/components/community/PostTagChip';
import { useCommunityPost, useCreatePost, useUpdatePost } from '@mobile/hooks/useCommunity';
import { useBottomBarPadding } from '@mobile/hooks/useBottomInset';
import {
  createTypeToUi,
  formatEventDate,
  uiTypeToCreate,
} from '@mobile/lib/communityUtils';
import type { CreatePostUiType } from '@mobile/types';
import { uploadImageToFirebase } from '@mobile/lib/storage';
import { e2ePlaceholderImageUri } from '@mobile/lib/e2eImage';
import { colors, spacing } from '@mobile/theme';
import { styles } from './styles/create-post-screen.styles';
import { noticeDialog } from '@mobile/store/confirmDialogStore';

const POST_TYPES: CreatePostUiType[] = ['Q&A', 'Marketplace', 'Event'];

function sanitizeDecimal(value: string) {
  const cleaned = value.replace(/[^0-9.]/g, '');
  const parts = cleaned.split('.');
  if (parts.length <= 1) return cleaned;
  return `${parts[0]}.${parts.slice(1).join('')}`;
}

function sanitizeInteger(value: string) {
  return value.replace(/[^0-9]/g, '');
}

/** Type-specific so the marketplace line stays exactly what the E2E flow asserts. */
function reviewNotice(type: CreatePostUiType, editing: boolean): string {
  const noun = type === 'Marketplace' ? 'listing' : type === 'Event' ? 'event' : 'post';
  if (editing) return `Saving sends this ${noun} back for review before it goes live again.`;
  if (type === 'Marketplace') {
    return 'Listings are reviewed by our team before they appear in the marketplace.';
  }
  return `${type === 'Event' ? 'Events' : 'Posts'} are reviewed by our team before they appear in the community.`;
}

export default function CreatePostScreen() {
  const bottomPadding = useBottomBarPadding(spacing['4xl']);
  const router = useRouter();
  const params = useLocalSearchParams<{
    type?: string;
    /** Set when editing an existing post — the screen doubles as the editor. */
    postId?: string;
  }>();
  const editingId = params.postId ? Number(params.postId) : undefined;
  const initialType =
    params.type === 'marketplace' || params.type === 'event' || params.type === 'qa'
      ? params.type === 'qa'
        ? 'Q&A'
        : params.type === 'marketplace'
          ? 'Marketplace'
          : 'Event'
      : 'Q&A';

  const [postType, setPostType] = useState<CreatePostUiType>(initialType);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [price, setPrice] = useState('');
  const [location, setLocation] = useState('');
  const [maxAttendees, setMaxAttendees] = useState('');
  const [eventDate, setEventDate] = useState(new Date(Date.now() + 86_400_000));
  // iOS shows an inline date-and-time picker under the field.
  const [showIosPicker, setShowIosPicker] = useState(false);
  const [selectedTags, setSelectedTags] = useState<(typeof COMMUNITY_TAGS)[number][]>([]);
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  /**
   * Android has no combined date-and-time dialog — asking the declarative
   * picker for mode="datetime" crashed the app when the dialog closed — so it
   * runs as two imperative dialogs: the day, then the time on that day.
   */
  function openEventDatePicker() {
    if (Platform.OS === 'ios') {
      setShowIosPicker((shown) => !shown);
      return;
    }
    DateTimePickerAndroid.open({
      value: eventDate,
      mode: 'date',
      minimumDate: new Date(),
      onChange: (dateEvent, day) => {
        if (dateEvent.type !== 'set' || !day) return;
        DateTimePickerAndroid.open({
          value: day,
          mode: 'time',
          onChange: (timeEvent, time) => {
            if (timeEvent.type === 'set' && time) setEventDate(time);
          },
        });
      },
    });
  }

  const createPost = useCreatePost();
  const updatePost = useUpdatePost();
  const { data: existingPost } = useCommunityPost(editingId);

  // A screen kept mounted keeps its state, so a later open from another
  // filter (Events after Q&A) must still start on the type it asked for.
  useEffect(() => {
    if (!editingId) setPostType(initialType);
  }, [editingId, initialType]);

  // Seed the form from the post being edited, once it arrives.
  useEffect(() => {
    if (!existingPost) return;
    setPostType(createTypeToUi(existingPost.type));
    setTitle(existingPost.title ?? '');
    setBody(existingPost.body ?? '');
    setPrice(existingPost.price !== null ? String(existingPost.price) : '');
    setLocation(existingPost.location ?? '');
    setMaxAttendees(existingPost.maxAttendees !== null ? String(existingPost.maxAttendees) : '');
    if (existingPost.eventStartsAt) setEventDate(new Date(existingPost.eventStartsAt));
    setSelectedTags(
      existingPost.tags.filter((tag): tag is (typeof COMMUNITY_TAGS)[number] =>
        (COMMUNITY_TAGS as readonly string[]).includes(tag),
      ),
    );
    setImageUri(existingPost.imageUrls[0] ?? null);
  }, [existingPost]);

  const exitCreatePost = () => {
    router.back();
  };

  const canPost =
    postType === 'Q&A'
      ? body.trim().length > 0
      : postType === 'Marketplace'
        ? title.trim().length > 0 && price.trim().length > 0 && !!imageUri
        : title.trim().length > 0 && location.trim().length > 0;

  const handleToggleTag = (tag: (typeof COMMUNITY_TAGS)[number]) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : prev.length < 5 ? [...prev, tag] : prev,
    );
  };

  const handlePickImage = async () => {
    // Under E2E the picker is a bundled placeholder — the Android photo picker
    // is system UI a device flow cannot drive; the real upload still runs.
    const e2eUri = await e2ePlaceholderImageUri();
    if (e2eUri) {
      setImageUri(e2eUri);
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      let imageUrls: string[] = [];
      if (imageUri) {
        // An https URI is a photo that is already in storage (we're editing and
        // the seller kept it) — only a freshly picked local file needs uploading.
        const url = imageUri.startsWith('http')
          ? imageUri
          : await uploadImageToFirebase(imageUri, 'community-posts');
        imageUrls = [url];
      }

      if (editingId) {
        await updatePost.mutateAsync({
          postId: editingId,
          body: {
            title: title.trim() || undefined,
            body: body.trim() || undefined,
            imageUrls,
            ...(price.trim() ? { price: Number(price) } : {}),
            ...(postType === 'Event'
              ? {
                  location: location.trim(),
                  eventStartsAt: eventDate.toISOString(),
                  maxAttendees: maxAttendees.trim() ? Number(maxAttendees) : null,
                }
              : {}),
            tags: selectedTags,
          },
        });
        exitCreatePost();
        return;
      }

      const apiType = uiTypeToCreate(postType);
      let payload: CreateCommunityPostRequest;

      if (apiType === 'qa') {
        payload = {
          type: 'qa',
          body: body.trim(),
          title: title.trim() || undefined,
          tags: selectedTags,
          imageUrls,
        };
      } else if (apiType === 'marketplace') {
        payload = {
          type: 'marketplace',
          title: title.trim(),
          body: body.trim() || undefined,
          price: Number(price),
          tags: selectedTags,
          imageUrls,
        };
      } else {
        payload = {
          type: 'event',
          title: title.trim(),
          body: body.trim() || undefined,
          location: location.trim(),
          eventStartsAt: eventDate.toISOString(),
          price: price.trim() ? Number(price) : undefined,
          maxAttendees: maxAttendees.trim() ? Number(maxAttendees) : undefined,
          tags: selectedTags,
          imageUrls,
        };
      }

      await createPost.mutateAsync(payload);
      exitCreatePost();
    } catch (err) {
      noticeDialog({
        title: editingId ? 'Could not save changes' : 'Could not create post',
        message: err instanceof Error ? err.message : 'Unknown error',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={styles.container}>
      <View style={styles.header}>
        <Pressable
          onPress={exitCreatePost}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={24} color={colors.textDark} />
        </Pressable>
        <Text style={styles.headerTitle}>
          {editingId ? (postType === 'Marketplace' ? 'Edit listing' : 'Edit post') : 'Create post'}
        </Text>
        <Pressable
          testID="createPost.submit"
          style={[styles.postButton, (!canPost || submitting) && styles.postButtonDisabled]}
          disabled={!canPost || submitting}
          onPress={handleSubmit}
        >
          {submitting ? (
            <ActivityIndicator color={colors.white} size="small" />
          ) : (
            <Text style={[styles.postButtonText, (!canPost || submitting) && styles.postButtonTextDisabled]}>
              {editingId ? 'Resubmit' : 'Post'}
            </Text>
          )}
        </Pressable>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: bottomPadding }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* The type is fixed once a post exists — you edit a listing, not
            turn it into an event. */}
        {!editingId && (
          <View style={styles.fieldGroup}>
            <Text style={styles.sectionLabel}>Post type</Text>
            <View style={styles.typeChipsRow}>
              {POST_TYPES.map((type) => {
                const isActive = type === postType;
                return (
                  <Pressable
                    key={type}
                    style={[styles.typeChip, isActive && styles.typeChipActive]}
                    onPress={() => setPostType(type)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isActive }}
                  >
                    <Ionicons
                      name={POST_TYPE_ICONS[uiTypeToCreate(type)]}
                      size={16}
                      color={isActive ? colors.white : colors.textTertiary}
                    />
                    <Text style={[styles.typeChipText, isActive && styles.typeChipTextActive]}>
                      {type}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        )}

        <View style={styles.reviewNotice}>
          <Ionicons name="shield-checkmark-outline" size={16} color={colors.textTertiary} />
          <Text style={styles.reviewNoticeText}>
            {reviewNotice(postType, Boolean(editingId))}
          </Text>
        </View>

        {editingId && existingPost?.moderationStatus === 'rejected' && existingPost.rejectionReason && (
          <View style={styles.rejectionNotice}>
            <Ionicons name="alert-circle" size={16} color={colors.error} />
            <Text style={styles.rejectionNoticeText}>{existingPost.rejectionReason}</Text>
          </View>
        )}

        {(postType === 'Marketplace' || postType === 'Event') && (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>
              {postType === 'Marketplace' ? 'Product name' : 'Event name'}
            </Text>
            <TextInput
              testID="createPost.title"
              style={styles.textInput}
              placeholder={postType === 'Marketplace' ? 'e.g. Stroller, clothes bundle…' : 'e.g. Moms coffee morning'}
              placeholderTextColor={colors.textPlaceholder}
              value={title}
              onChangeText={setTitle}
            />
          </View>
        )}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>
            {postType === 'Q&A' ? 'Your question' : 'Description'}
            {postType !== 'Q&A' && <Text style={styles.fieldOptional}> (optional)</Text>}
          </Text>
          <TextInput
            testID="createPost.body"
            style={[styles.textInput, styles.textArea]}
            placeholder={
              postType === 'Q&A'
                ? "What's on your mind?"
                : 'Add a few details to help others…'
            }
            placeholderTextColor={colors.textPlaceholder}
            value={body}
            onChangeText={setBody}
            multiline
            textAlignVertical="top"
          />
        </View>

        {postType === 'Marketplace' && (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Price</Text>
            <View style={styles.priceInputContainer}>
              <Text style={styles.pricePrefix}>EGP</Text>
              <TextInput
                testID="createPost.price"
                style={styles.priceInput}
                placeholder="0"
                placeholderTextColor={colors.textPlaceholder}
                value={price}
                onChangeText={(text) => setPrice(sanitizeDecimal(text))}
                keyboardType="decimal-pad"
                inputMode="decimal"
              />
            </View>
          </View>
        )}

        {postType === 'Event' && (
          <>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Date & time</Text>
              <Pressable
                testID="createPost.eventDate"
                style={styles.selectField}
                onPress={openEventDatePicker}
                accessibilityRole="button"
              >
                <Ionicons name="calendar-outline" size={18} color={colors.textMuted} />
                <Text style={styles.selectFieldText}>
                  {formatEventDate(eventDate.toISOString())}
                </Text>
                <Ionicons name="chevron-down" size={16} color={colors.textMuted} />
              </Pressable>
              {Platform.OS === 'ios' && showIosPicker && (
                <DateTimePicker
                  value={eventDate}
                  mode="datetime"
                  minimumDate={new Date()}
                  onChange={(_event, date) => {
                    if (date) setEventDate(date);
                  }}
                />
              )}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Location</Text>
              <TextInput
                testID="createPost.location"
                style={styles.textInput}
                placeholder="Venue or address"
                placeholderTextColor={colors.textPlaceholder}
                value={location}
                onChangeText={setLocation}
              />
            </View>

            <View style={styles.numberRow}>
              <View style={styles.numberField}>
                <Text style={styles.fieldLabel}>
                  Ticket price<Text style={styles.fieldOptional}> (opt.)</Text>
                </Text>
                <View style={styles.priceInputContainer}>
                  <Text style={styles.pricePrefix}>EGP</Text>
                  <TextInput
                    style={styles.priceInput}
                    placeholder="Free"
                    placeholderTextColor={colors.textPlaceholder}
                    value={price}
                    onChangeText={(text) => setPrice(sanitizeDecimal(text))}
                    keyboardType="decimal-pad"
                    inputMode="decimal"
                  />
                </View>
              </View>
              <View style={styles.numberField}>
                <Text style={styles.fieldLabel}>
                  Capacity<Text style={styles.fieldOptional}> (opt.)</Text>
                </Text>
                <View style={styles.priceInputContainer}>
                  <Ionicons
                    name="people-outline"
                    size={18}
                    color={colors.textMuted}
                    style={styles.numberInputIcon}
                  />
                  <TextInput
                    testID="createPost.capacity"
                    style={styles.priceInput}
                    placeholder="20"
                    placeholderTextColor={colors.textPlaceholder}
                    value={maxAttendees}
                    onChangeText={(text) => setMaxAttendees(sanitizeInteger(text))}
                    keyboardType="number-pad"
                    inputMode="numeric"
                  />
                </View>
              </View>
            </View>
          </>
        )}

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>
            Photo{postType === 'Marketplace' ? ' *' : ''}
            {postType !== 'Marketplace' && <Text style={styles.fieldOptional}> (optional)</Text>}
          </Text>
          <View style={styles.imagePickerRow}>
            <Pressable style={styles.imagePickerButton} onPress={handlePickImage}>
              <Ionicons name="camera-outline" size={18} color={colors.textTertiary} />
              <Text style={styles.imagePickerText}>Add photo</Text>
            </Pressable>
            {imageUri && (
              <View style={styles.imagePreviewWrap}>
                <Image source={{ uri: imageUri }} style={styles.imagePreview} />
                <Pressable
                  accessibilityLabel="Remove photo"
                  style={styles.imagePreviewRemove}
                  onPress={() => setImageUri(null)}
                >
                  <Ionicons name="close" size={12} color={colors.white} />
                </Pressable>
              </View>
            )}
          </View>
        </View>

        <View style={styles.tagsContainer}>
          <Text style={styles.fieldLabel}>Tags</Text>
          <View style={styles.tagsRow}>
            {COMMUNITY_TAGS.map((tag) => {
              const isActive = selectedTags.includes(tag);
              return (
                <Pressable
                  key={tag}
                  style={[styles.tagChip, isActive && styles.tagChipActive]}
                  onPress={() => handleToggleTag(tag)}
                >
                  <Text style={[styles.tagChipText, isActive && styles.tagChipTextActive]}>
                    {tag}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
