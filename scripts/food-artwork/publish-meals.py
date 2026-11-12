#!/usr/bin/env python3
"""登记已经目视审核的整餐插画，并生成公开 WebP。"""
import argparse
import re
from datetime import date
from pathlib import Path

from build import OUTPUT, PILLOW_VERSION, ROOT, cached_variants, digest, thumbnail
from review import read, write


def publish(queue_path, review_path, reviewed_at):
    if PILLOW_VERSION != '12.3.0':
        raise ValueError('需要 Pillow 12.3.0')
    queue = read(queue_path)
    reviewed = read(review_path)['items']
    by_key = {item['key']: item for item in queue['artworks']}
    meal_ids = {plan['id'] for plan in read(ROOT / 'catalog/meals.json')['meals']}
    index_path = ROOT / 'catalog/meal-artwork.json'
    index = read(index_path) if index_path.exists() else {'schema_version': 1, 'artworks': {}}
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for entry in reviewed:
        artwork = by_key[entry['key']]
        key = artwork['meal_id']
        source = ROOT / 'sources/artwork/originals/meals' / (key + '.png')
        if key not in meal_ids or not re.fullmatch(r'[a-z0-9]+(?:-[a-z0-9]+)*', key):
            raise ValueError(f'未知餐食：{key}')
        if source.resolve() != (ROOT / artwork['original']).resolve() or artwork['status'] not in ('generated', 'approved'):
            raise ValueError(f'没有可登记的整餐原稿：{key}')
        original_sha = digest(source.read_bytes())
        if entry['original_sha256'] != original_sha:
            raise ValueError(f'审核后原稿已变化：{key}')
        variants = cached_variants(index['artworks'].get(key), original_sha)
        if variants is None:
            variants = {}
            for size, limit in ((256, 24 * 1024), (512, 64 * 1024)):
                data = thumbnail(source, size, limit)
                sha = digest(data)
                name = f'meal-{key}.{sha[:16]}.{size}.webp'
                (OUTPUT / name).write_bytes(data)
                variants[str(size)] = {
                    'path': 'assets/food-artwork/' + name,
                    'width': size, 'height': size, 'bytes': len(data), 'sha256': sha,
                }
        index['artworks'][key] = {'original_sha256': original_sha, 'variants': variants}
        artwork['status'] = 'approved'
        artwork['review'] = str(review_path.relative_to(ROOT))
        artwork['visual_review'] = {
            'decision': 'approved',
            'reviewer': 'Codex visual inspection; no human sign-off claimed',
            'reviewed_at': reviewed_at.isoformat(),
            'original_sha256': original_sha,
            'checks': ['默认搭配食材可辨认，已查看原稿和 44px 预览', '真实透明背景，主体完整，品牌搭配无标识'],
        }
    write(index_path, index)
    write(queue_path, queue)
    print(f'已登记 {len(reviewed)} 张整餐插画')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('queue', type=Path)
    parser.add_argument('review', type=Path)
    parser.add_argument('--reviewed-at', type=date.fromisoformat, required=True)
    args = parser.parse_args()
    publish(args.queue.resolve(), args.review.resolve(), args.reviewed_at)
